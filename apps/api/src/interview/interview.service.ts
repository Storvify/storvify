import { createHash } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  aiUsage,
  books,
  followUpReports,
  interviewMessages,
  interviewSessions,
  questions,
  questionTranslations,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { bookTopics, getTemplate } from '@storvify/prompts';
import {
  answersEditable,
  AUDIO_BUCKET,
  FOLLOW_UP_JOB,
  followUpEditJob,
  JOB_NAMES,
  QUEUES,
  SCRIBE_MODEL,
  scribeCost,
  storyMethod,
  transcribe,
  TRANSCRIBE_JOB,
  type Answer,
  type AudioMimeType,
  type BookAnswers,
  type Dictation,
  type DictationResult,
  type FollowUpJob,
  type FollowUpKind,
  type InterviewAnswer,
  type Locale,
  type ReportFollowUp,
  type SaveAudioAnswer,
  type SaveTextAnswer,
  type TopicFollowUp,
  type TranscribeAnswerJob,
  type UpdateAnswer,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, count, eq, gt, isNull, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { DB, SUPABASE, type Supabase } from '../db/db.module';

// Højst så mange dikteringer pr. bruger den seneste time, på tværs af bøgerne.
// Hver er et kald til Scribe, som api'en betaler med det samme.
export const DICTATIONS_PER_HOUR = 60;

const EXTENSIONS: Record<AudioMimeType, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
};

// Det opfølgende spørgsmål, et svar er givet til, fra et left join. Null for
// svar på emnets hovedspørgsmål.
function followUpOf(row: {
  question: string | null;
  followUpId: string | null;
  followUpKind: FollowUpKind | null;
  followUpPrompts: string[] | null;
}): TopicFollowUp | null {
  if (row.followUpId === null || row.followUpKind === null || row.question === null) return null;
  return {
    id: row.followUpId,
    kind: row.followUpKind,
    text: row.question,
    prompts: row.followUpPrompts ?? [],
  };
}

// Det af emnets hovedspørgsmål, et svar er givet til (0 er det første). Null
// for et svar på et opfølgende spørgsmål og for et minde uden emne. Et svar
// på et reservespørgsmål hører til det hovedspørgsmål, det er reserve til.
function questionIndexOf(
  input: { topicKey?: string; questionIndex?: number },
  followUpId: string | undefined,
  reserve: { topicQuestion: number } | undefined,
): number | null {
  return followUpId || !input.topicKey
    ? null
    : (reserve?.topicQuestion ?? input.questionIndex ?? 0);
}

// Reservespørgsmålet, et svar er givet til, fra et left join. Null for andre svar.
function reserveOf(row: { reserveId: string | null; reserveText: string | null }): Answer['reserve'] {
  return row.reserveId && row.reserveText ? { id: row.reserveId, text: row.reserveText } : null;
}

// Et lydsvars id regnes ud fra bogen og selve lyden, så den samme optagelse
// sendt to gange (fx igen efter at have forladt interviewet, mens den blev
// gemt) rammer det samme id, og databasen gemmer den kun én gang (#110).
// Id'et er en UUID version 8, så versions- og variantcifret skal sættes: appen
// og workeren afviser ellers id'et (z.uuid() kræver variant 8, 9, a eller b).
function audioAnswerId(bookId: string, audio: Buffer): string {
  const hex = createHash('sha256').update(bookId).update(audio).digest('hex');
  const variant = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// Så længe "Dine svar" venter på køen for at se, om en transskribering er
// fejlet. Redis svarer på millisekunder; uden Redis svarer køen aldrig.
const QUEUE_WAIT_MS = 1_000;

@Injectable()
export class InterviewService {
  private readonly logger = new Logger(InterviewService.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.transcription) private readonly transcription: Queue<TranscribeAnswerJob>,
    @InjectQueue(QUEUES.followUps) private readonly followUps: Queue<FollowUpJob>,
    @Inject(SUPABASE) private readonly supabase: Supabase,
  ) {}

  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private get audio() {
    return this.supabase.storage.from(AUDIO_BUCKET);
  }

  async saveText(userId: string, bookId: string, input: SaveTextAnswer): Promise<InterviewAnswer> {
    const sessionId = await this.session(userId, bookId, input.topicKey);
    const followUpId = await this.followUp(bookId, input.topicKey, input.followUpId);
    const reserve = await this.reserve(input.topicKey, input.reserveQuestionId);
    const { id, created } = await this.insertAnswer({
      sessionId,
      topicKey: input.topicKey,
      content: input.text,
      followUpId,
      questionIndex: questionIndexOf(input, followUpId, reserve),
      reserveQuestionId: reserve?.id,
    });
    // Emnet har fået ny tekst: workeren skriver nye opfølgende spørgsmål. Et
    // lydsvar gør det samme, når det er skrevet ned. Svaret er gemt nu, så
    // kaldet venter ikke på køen; uden Redis ville det ellers hænge.
    if (created && input.topicKey) {
      this.followUps
        .add('write', { bookId, topicKey: input.topicKey }, FOLLOW_UP_JOB)
        .catch((error: unknown) =>
          this.logger.error(`Opfølgende spørgsmål til svar ${id} kom ikke i kø`, error),
        );
    }
    return { id, topicKey: input.topicKey ?? null, kind: 'text' };
  }

  /**
   * Fortælleren melder, at et opfølgende spørgsmål ikke passer ("Passer
   * ikke?", M9). Meldingen gemmes til admin, og et åbent spørgsmål vises ikke
   * igen. Er der ikke flere åbne spørgsmål til emnet, skriver workeren nye;
   * det meldte står blandt de stillede, så det ikke kommer igen. Én melding
   * pr. spørgsmål og fortæller: en melding mere ændrer ikke noget.
   */
  async reportFollowUp(
    userId: string,
    bookId: string,
    followUpId: string,
    input: ReportFollowUp,
  ): Promise<void> {
    await this.books.getAsCreator(userId, bookId);
    const [question] = await this.db
      .select({ topicKey: topicFollowUps.topicKey })
      .from(topicFollowUps)
      .where(and(eq(topicFollowUps.id, followUpId), eq(topicFollowUps.bookId, bookId)));
    if (!question) throw new NotFoundException(`Follow-up ${followUpId} not found`);
    const open = await this.db.transaction(async (tx) => {
      await tx
        .insert(followUpReports)
        .values({
          followUpId,
          bookId,
          userId,
          reason: input.reason,
          // Kun "Andet" har en tekst; den gemmes ikke ved de faste grunde.
          note: input.reason === 'other' ? input.note || null : null,
        })
        .onConflictDoNothing();
      await tx
        .update(topicFollowUps)
        .set({ status: 'dismissed' })
        .where(and(eq(topicFollowUps.id, followUpId), eq(topicFollowUps.status, 'open')));
      return tx
        .select({ id: topicFollowUps.id })
        .from(topicFollowUps)
        .where(
          and(
            eq(topicFollowUps.bookId, bookId),
            eq(topicFollowUps.topicKey, question.topicKey),
            eq(topicFollowUps.status, 'open'),
          ),
        );
    });
    if (open.length === 0) {
      this.followUps
        .add('write', { bookId, topicKey: question.topicKey }, FOLLOW_UP_JOB)
        .catch((error: unknown) =>
          this.logger.error(`Nye spørgsmål efter melding om ${followUpId} kom ikke i kø`, error),
        );
    }
  }

  // Filen uploades før rækken, så en række aldrig peger på en fil, der ikke
  // findes. Fejler rækken, fjernes filen igen; ellers tager 7-dages-oprydningen
  // den.
  async saveAudio(
    userId: string,
    bookId: string,
    input: SaveAudioAnswer,
    mimeType: AudioMimeType,
    audio: Buffer,
  ): Promise<InterviewAnswer> {
    const sessionId = await this.session(userId, bookId, input.topicKey);
    // Før uploadet, så et forkert spørgsmål ikke efterlader en fil.
    const followUpId = await this.followUp(bookId, input.topicKey, input.followUpId);
    const reserve = await this.reserve(input.topicKey, input.reserveQuestionId);
    const id = audioAnswerId(bookId, audio);
    // Er optagelsen allerede gemt, er der intet at gøre. Lyden kan være
    // slettet efter transskriptionen, så den lægges ikke op igen.
    const [existing] = await this.db
      .select({ id: interviewMessages.id })
      .from(interviewMessages)
      .where(and(eq(interviewMessages.id, id), eq(interviewMessages.sessionId, sessionId)));
    if (existing) return { id, topicKey: input.topicKey ?? null, kind: 'voice' };
    const path = `${bookId}/${id}.${EXTENSIONS[mimeType]}`;
    // upsert: sendes den samme optagelse to gange samtidig, er filen den samme.
    const { error } = await this.audio.upload(path, audio, { contentType: mimeType, upsert: true });
    if (error) throw error;
    let created: boolean;
    try {
      ({ created } = await this.insertAnswer({
        id,
        sessionId,
        topicKey: input.topicKey,
        audioPath: path,
        audioDurationMs: input.durationMs,
        followUpId,
        questionIndex: questionIndexOf(input, followUpId, reserve),
        reserveQuestionId: reserve?.id,
      }));
    } catch (err) {
      await this.audio.remove([path]);
      throw err;
    }
    if (!created) return { id, topicKey: input.topicKey ?? null, kind: 'voice' };
    // Svaret er gemt nu, så kaldet venter ikke på køen. Hang det uden Redis,
    // beholdt appen optagelsen som kladde, selvom svaret var gemt. Kommer
    // jobbet ikke i kø, viser "Dine svar" svaret som fejlet med "Prøv igen".
    this.transcription
      .add(JOB_NAMES.transcribe, { messageId: id }, { ...TRANSCRIBE_JOB, jobId: id })
      .catch((error: unknown) =>
        this.logger.error(`Transskribering af svar ${id} kom ikke i kø`, error),
      );
    return { id, topicKey: input.topicKey ?? null, kind: 'voice' };
  }

  /**
   * Diktering i skriv-svaret. Lyden går direkte til Scribe på bogens sprog og
   * gemmes hverken i Storage eller i databasen; kun prisen logges.
   */
  async dictate(
    userId: string,
    bookId: string,
    input: Dictation,
    mimeType: AudioMimeType,
    audio: Buffer,
  ): Promise<DictationResult> {
    const book = await this.books.getAsCreator(userId, bookId);
    const [recent] = await this.db
      .select({ count: count() })
      .from(aiUsage)
      .innerJoin(books, eq(books.id, aiUsage.bookId))
      .where(
        and(
          eq(books.creatorId, userId),
          eq(aiUsage.step, 'dictation'),
          gt(aiUsage.createdAt, sql`now() - interval '1 hour'`),
        ),
      );
    if ((recent?.count ?? 0) >= DICTATIONS_PER_HOUR) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    const text = await transcribe(
      ENV.ELEVENLABS_API_KEY,
      new Blob([audio], { type: mimeType }),
      `dictation.${EXTENSIONS[mimeType]}`,
      book.locale,
    );
    await this.db.insert(aiUsage).values({
      bookId,
      step: 'dictation',
      model: SCRIBE_MODEL,
      inputTokens: 0,
      outputTokens: 0,
      cost: scribeCost(input.durationMs),
    });
    return { text };
  }

  /**
   * Svarene pr. emne til gennemgangen (designet "Gennemgå dine svar"). Emnernes
   * titler er på appens sprog, når det sendes med, ellers på bogens. Svarene
   * kan rettes, mens bogen er i interviewet; derefter bygger fakta på dem.
   */
  async listAnswers(userId: string, bookId: string, locale?: Locale): Promise<BookAnswers> {
    const book = await this.books.getAsCreator(userId, bookId);
    const template = getTemplate(book.templateId, book.templateVersion);
    const topics = bookTopics(template, await this.books.chosenTopics(bookId));
    const rows = await this.db
      .select({
        id: interviewMessages.id,
        topicKey: interviewMessages.topicKey,
        content: interviewMessages.content,
        question: topicFollowUps.text,
        followUpId: topicFollowUps.id,
        followUpKind: topicFollowUps.kind,
        followUpPrompts: topicFollowUps.prompts,
        questionIndex: interviewMessages.questionIndex,
        reserveId: questions.id,
        reserveText: sql<string | null>`coalesce(${questionTranslations.text}, ${questions.text})`,
        audioPath: interviewMessages.audioPath,
        audioDeletedAt: interviewMessages.audioDeletedAt,
        durationMs: interviewMessages.audioDurationMs,
        createdAt: interviewMessages.createdAt,
        editedAt: interviewMessages.editedAt,
        unclearAt: interviewMessages.unclearAt,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
      .leftJoin(questions, eq(questions.id, interviewMessages.reserveQuestionId))
      .leftJoin(
        questionTranslations,
        and(
          eq(questionTranslations.questionId, questions.id),
          eq(questionTranslations.locale, locale ?? book.locale),
        ),
      )
      .where(eq(interviewSessions.bookId, bookId))
      .orderBy(asc(interviewMessages.createdAt));
    const waiting = rows.filter((row) => row.content === null && row.audioPath);
    const failed = new Set(
      (
        await Promise.all(
          waiting.map(async (row) =>
            row.audioDeletedAt || (await this.transcriptionFailed(row.id)) ? [row.id] : [],
          ),
        )
      ).flat(),
    );
    const toAnswer = (row: (typeof rows)[number]): Answer => ({
      id: row.id,
      kind: row.audioPath ? 'voice' : 'text',
      text: row.content,
      question: row.question,
      followUp: followUpOf(row),
      questionIndex: row.questionIndex,
      reserve: reserveOf(row),
      failed: failed.has(row.id),
      durationMs: row.durationMs,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      unclear: row.unclearAt !== null,
    });
    return {
      editable: answersEditable(book),
      topics: topics.map((chapter) => ({
        key: chapter.key,
        title: chapter.title[locale ?? book.locale],
        answers: rows.filter((row) => row.topicKey === chapter.key).map(toAnswer),
      })),
    };
  }

  // Brugeren retter teksten i et svar, mens bogen er i interviewet. Den
  // oprindelige transskription gemmes ikke ved siden af.
  async updateAnswer(
    userId: string,
    bookId: string,
    answerId: string,
    input: UpdateAnswer,
  ): Promise<Answer> {
    const book = await this.books.getAsCreator(userId, bookId);
    if (!answersEditable(book)) {
      throw new ConflictException('Answers can only be edited during the interview');
    }
    const [row] = await this.db
      .select({
        content: interviewMessages.content,
        topicKey: interviewMessages.topicKey,
        question: topicFollowUps.text,
        followUpId: topicFollowUps.id,
        followUpKind: topicFollowUps.kind,
        followUpPrompts: topicFollowUps.prompts,
        questionIndex: interviewMessages.questionIndex,
        reserveId: questions.id,
        reserveText: sql<string | null>`coalesce(${questionTranslations.text}, ${questions.text})`,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
      .leftJoin(questions, eq(questions.id, interviewMessages.reserveQuestionId))
      .leftJoin(
        questionTranslations,
        and(eq(questionTranslations.questionId, questions.id), eq(questionTranslations.locale, book.locale)),
      )
      .where(and(eq(interviewSessions.bookId, bookId), eq(interviewMessages.id, answerId)));
    if (!row) throw new NotFoundException(`Answer ${answerId} not found`);
    if (row.content === null) throw new ConflictException('The answer is still being transcribed');
    const [updated] = await this.db
      .update(interviewMessages)
      // Et rettet svar er ikke længere markeret som uklart; det læses igen,
      // næste gang bogen gøres klar.
      .set({ content: input.text, editedAt: new Date(), unclearAt: null })
      .where(eq(interviewMessages.id, answerId))
      .returning({
        id: interviewMessages.id,
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        createdAt: interviewMessages.createdAt,
        editedAt: interviewMessages.editedAt,
      });
    // De opfølgende spørgsmål bygger på svarene, så de laves om, når et svar
    // er rettet eller slettet. Kaldet venter ikke på køen, som i saveText.
    if (row.topicKey && input.text !== row.content) {
      this.followUps
        .add('write', { bookId: book.id, topicKey: row.topicKey }, followUpEditJob(book.id, row.topicKey))
        .catch((error: unknown) =>
          this.logger.error(`Nye spørgsmål efter rettelse af svar ${answerId} kom ikke i kø`, error),
        );
    }
    return {
      id: updated!.id,
      kind: updated!.audioPath ? 'voice' : 'text',
      text: updated!.content,
      question: row.question,
      followUp: followUpOf(row),
      questionIndex: row.questionIndex,
      reserve: reserveOf(row),
      failed: false,
      durationMs: updated!.durationMs,
      createdAt: updated!.createdAt.toISOString(),
      editedAt: updated!.editedAt?.toISOString() ?? null,
      unclear: false,
    };
  }

  /**
   * Et lydsvar, der ikke kunne skrives ned, sættes i kø igen. Er jobbet væk
   * (fx tømt kø), lægges et nyt; er det stadig i gang, sker der intet.
   */
  async retryTranscription(userId: string, bookId: string, answerId: string): Promise<void> {
    await this.books.getAsCreator(userId, bookId);
    const [row] = await this.db
      .select({
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        audioDeletedAt: interviewMessages.audioDeletedAt,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(and(eq(interviewSessions.bookId, bookId), eq(interviewMessages.id, answerId)));
    if (!row) throw new NotFoundException(`Answer ${answerId} not found`);
    if (row.content !== null) return;
    if (!row.audioPath || row.audioDeletedAt) {
      throw new ConflictException('The audio is no longer stored');
    }
    const job = await this.transcription.getJob(answerId);
    if (!job) {
      await this.transcription.add(
        JOB_NAMES.transcribe,
        { messageId: answerId },
        { ...TRANSCRIBE_JOB, jobId: answerId },
      );
    } else if (await job.isFailed()) {
      await job.retry();
    }
  }

  // Et svar uden tekst er fejlet, når jobbet har opbrugt sine forsøg eller er væk.
  // Svarer køen ikke (fx uden Redis), står svaret som "Skrives ned …", så
  // "Dine svar" ikke hænger.
  private transcriptionFailed(answerId: string): Promise<boolean> {
    const lookup = this.transcription
      .getJob(answerId)
      .then(async (job) => !job || (await job.isFailed()));
    const unknown = new Promise<boolean>((resolve) => {
      setTimeout(resolve, QUEUE_WAIT_MS, false).unref();
    });
    return Promise.race([lookup, unknown]);
  }

  // Spørgsmålet, svaret er givet til, skal høre til bogen og til svarets emne.
  private async followUp(
    bookId: string,
    topicKey: string | undefined,
    followUpId: string | undefined,
  ): Promise<string | undefined> {
    if (!followUpId) return undefined;
    const [row] = await this.db
      .select({ id: topicFollowUps.id })
      .from(topicFollowUps)
      .where(
        and(
          eq(topicFollowUps.id, followUpId),
          eq(topicFollowUps.bookId, bookId),
          eq(topicFollowUps.topicKey, topicKey ?? ''),
        ),
      );
    if (!row) throw new BadRequestException(`Unknown follow-up ${followUpId}`);
    return row.id;
  }

  // Reservespørgsmålet, et svar er givet til. Det skal høre til svarets emne
  // og ikke være arkiveret.
  private async reserve(
    topicKey: string | undefined,
    reserveQuestionId: string | undefined,
  ): Promise<{ id: string; topicQuestion: number } | undefined> {
    if (!reserveQuestionId) return undefined;
    const [row] = await this.db
      .select({ id: questions.id, topicQuestion: questions.topicQuestion })
      .from(questions)
      .where(
        and(
          eq(questions.id, reserveQuestionId),
          eq(questions.topicKey, topicKey ?? ''),
          isNull(questions.archivedAt),
        ),
      );
    if (!row || row.topicQuestion === null) {
      throw new BadRequestException(`Unknown reserve question ${reserveQuestionId}`);
    }
    return { id: row.id, topicQuestion: row.topicQuestion };
  }

  // Svaret gemmes, og spørgsmålet, det er givet til, er dermed besvaret, også
  // hvis nye spørgsmål nåede at afløse det, mens brugeren svarede.
  //
  // Det samme svar gemmes kun én gang (#110): appen kan sende det igen, hvis
  // man forlader interviewet, mens det gemmes, og kommer tilbage. Et lydsvar
  // har et id ud fra lyden, så primærnøglen fanger det. Et skrevet svar er en
  // dublet, når samme tekst allerede står under samme spørgsmål; låsen på
  // interviewet gør, at to samtidige kald ikke begge når at indsætte.
  private insertAnswer(
    values: typeof interviewMessages.$inferInsert,
  ): Promise<{ id: string; created: boolean }> {
    return this.db.transaction(async (tx) => {
      if (values.content !== undefined) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${values.sessionId}))`);
        const [same] = await tx
          .select({ id: interviewMessages.id })
          .from(interviewMessages)
          .where(
            and(
              eq(interviewMessages.sessionId, values.sessionId),
              eq(interviewMessages.content, values.content ?? ''),
              isNull(interviewMessages.audioPath),
              values.topicKey ? eq(interviewMessages.topicKey, values.topicKey) : isNull(interviewMessages.topicKey),
              values.followUpId ? eq(interviewMessages.followUpId, values.followUpId) : isNull(interviewMessages.followUpId),
              values.questionIndex != null
                ? eq(interviewMessages.questionIndex, values.questionIndex)
                : isNull(interviewMessages.questionIndex),
              values.reserveQuestionId
                ? eq(interviewMessages.reserveQuestionId, values.reserveQuestionId)
                : isNull(interviewMessages.reserveQuestionId),
            ),
          );
        if (same) return { id: same.id, created: false };
      }
      const [row] = await tx
        .insert(interviewMessages)
        .values(values)
        .onConflictDoNothing({ target: interviewMessages.id })
        .returning({ id: interviewMessages.id });
      if (!row) return { id: values.id!, created: false };
      if (values.followUpId) {
        await tx
          .update(topicFollowUps)
          .set({ status: 'answered' })
          .where(eq(topicFollowUps.id, values.followUpId));
      }
      return { id: row.id, created: true };
    });
  }

  /**
   * Bogens interview, oprettet ved første svar. Tjekker adgang og emne: en
   * guidet bog kræver et emne fra skabelonen, et minde i Fortæl frit har intet.
   */
  private async session(
    userId: string,
    bookId: string,
    topicKey: string | undefined,
  ): Promise<string> {
    const book = await this.books.getAsCreator(userId, bookId);
    if (storyMethod(book.templateId) === 'free') {
      if (topicKey !== undefined) throw new BadRequestException('A memory has no topic');
    } else {
      const template = getTemplate(book.templateId, book.templateVersion);
      const topics = bookTopics(template, await this.books.chosenTopics(bookId));
      if (!topics.some((chapter) => chapter.key === topicKey)) {
        throw new BadRequestException(`Unknown topic ${topicKey}`);
      }
    }
    const [row] = await this.db
      .insert(interviewSessions)
      .values({ bookId })
      .onConflictDoUpdate({ target: interviewSessions.bookId, set: { updatedAt: new Date() } })
      .returning({ id: interviewSessions.id });
    return row!.id;
  }
}
