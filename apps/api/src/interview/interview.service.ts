import { randomUUID } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { interviewMessages, interviewSessions, type Db } from '@storvify/db';
import { bookTopics, getTemplate } from '@storvify/prompts';
import {
  answersEditable,
  AUDIO_BUCKET,
  QUEUES,
  storyMethod,
  type Answer,
  type AudioMimeType,
  type BookAnswers,
  type InterviewAnswer,
  type Locale,
  type SaveAudioAnswer,
  type SaveTextAnswer,
  type TranscribeAnswerJob,
  type UpdateAnswer,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Queue } from 'bullmq';
import { and, asc, eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

const EXTENSIONS: Record<AudioMimeType, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
};

@Injectable()
export class InterviewService {
  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(AUDIO_BUCKET);

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.transcription) private readonly transcription: Queue<TranscribeAnswerJob>,
  ) {}

  async saveText(userId: string, bookId: string, input: SaveTextAnswer): Promise<InterviewAnswer> {
    const sessionId = await this.session(userId, bookId, input.topicKey);
    const [row] = await this.db
      .insert(interviewMessages)
      .values({ sessionId, topicKey: input.topicKey, content: input.text })
      .returning({ id: interviewMessages.id });
    return { id: row!.id, topicKey: input.topicKey ?? null, kind: 'text' };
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
    const id = randomUUID();
    const path = `${bookId}/${id}.${EXTENSIONS[mimeType]}`;
    const { error } = await this.audio.upload(path, audio, { contentType: mimeType });
    if (error) throw error;
    try {
      await this.db.insert(interviewMessages).values({
        id,
        sessionId,
        topicKey: input.topicKey,
        audioPath: path,
        audioDurationMs: input.durationMs,
      });
    } catch (err) {
      await this.audio.remove([path]);
      throw err;
    }
    // Svarets id som job-id, så samme svar aldrig transskriberes to gange.
    await this.transcription.add(
      'transcribe',
      { messageId: id },
      {
        jobId: id,
        attempts: 5,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: true,
      },
    );
    return { id, topicKey: input.topicKey ?? null, kind: 'voice' };
  }

  /**
   * Svarene pr. emne til gennemgangen (designet "Gennemgå dine svar"). Emnernes
   * titler er på appens sprog, når det sendes med, ellers på bogens. Svarene
   * kan rettes, mens bogen er i interviewet; derefter bygger fakta på dem.
   */
  async listAnswers(userId: string, bookId: string, locale?: Locale): Promise<BookAnswers> {
    const book = await this.books.get(userId, bookId);
    const template = getTemplate(book.templateId, book.templateVersion);
    const topics = bookTopics(template, await this.books.chosenTopics(bookId));
    const rows = await this.db
      .select({
        id: interviewMessages.id,
        topicKey: interviewMessages.topicKey,
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        createdAt: interviewMessages.createdAt,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(eq(interviewSessions.bookId, bookId))
      .orderBy(asc(interviewMessages.createdAt));
    const toAnswer = (row: (typeof rows)[number]): Answer => ({
      id: row.id,
      kind: row.audioPath ? 'voice' : 'text',
      text: row.content,
      durationMs: row.durationMs,
      createdAt: row.createdAt.toISOString(),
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
    const book = await this.books.get(userId, bookId);
    if (!answersEditable(book)) {
      throw new ConflictException('Answers can only be edited during the interview');
    }
    const [row] = await this.db
      .select({ content: interviewMessages.content })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(and(eq(interviewSessions.bookId, bookId), eq(interviewMessages.id, answerId)));
    if (!row) throw new NotFoundException(`Answer ${answerId} not found`);
    if (row.content === null) throw new ConflictException('The answer is still being transcribed');
    const [updated] = await this.db
      .update(interviewMessages)
      .set({ content: input.text })
      .where(eq(interviewMessages.id, answerId))
      .returning({
        id: interviewMessages.id,
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        createdAt: interviewMessages.createdAt,
      });
    return {
      id: updated!.id,
      kind: updated!.audioPath ? 'voice' : 'text',
      text: updated!.content,
      durationMs: updated!.durationMs,
      createdAt: updated!.createdAt.toISOString(),
    };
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
    const book = await this.books.get(userId, bookId);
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
