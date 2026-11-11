import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  bookAccess,
  giftCards,
  bookChapters,
  bookOutlines,
  bookPromptChoices,
  bookWritings,
  books,
  bookSetupSteps,
  interviewMessages,
  interviewSessions,
  profiles,
  storyBibles,
  type Db,
} from '@storvify/db';
import {
  bookTopics,
  getLatestTemplate,
  getTemplate,
  type PromptOption,
  type TemplatePrompt,
} from '@storvify/prompts';
import {
  BookSetupSchema,
  bookProgress,
  choosePrompt,
  nextSetupStep,
  QUEUES,
  resolveFlow,
  storyMethod,
  memoryMinutes,
  FREE_TALK_MINIMUM_MINUTES,
  lifeStage,
  PROMPT_UNANSWERED_DAYS,
  SETUP_STEPS,
  type Book,
  type BookMemories,
  type BookSetup,
  type BookStory,
  type CreateBook,
  type LifeStage,
  type Locale,
  type RenameBook,
  type SaveSetupStep,
  type SetupStep,
  type OutlineStatus,
  type PromptStats,
  type StoryBibleStatus,
  type WriteBookJob,
  type WritingStatus,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  max,
  or,
  sum,
} from 'drizzle-orm';
import { DB } from '../db/db.module';

type BookRow = typeof books.$inferSelect;

// Det, der afgør en bogs trin og fremskridt, hentet samlet for flere bøger.
interface BookState {
  completed: SetupStep[];
  memoryMinutes: number;
  factsStatus: StoryBibleStatus | null;
  outlineStatus: OutlineStatus | null;
  // Kapitler i den valgte disposition, eller null før der er valgt.
  outlineChapters: number | null;
  writingStatus: WritingStatus | null;
  chaptersWritten: number;
  // Kapitler, brugeren har godkendt og dermed låst. Alle låses på én gang.
  chaptersLocked: number;
  // Antal svar pr. emne (null er minder i Fortæl frit) og det seneste svar.
  answers: Map<string | null, number>;
  lastAnswerAt: Date | null;
}

// Næste trin udledes af de klarede trin i book_setup_steps. Flowet følger af
// bogtypen (docs/BOOK_FLOWS.md). Kapitlerne er dispositionens, når den er
// valgt, og ellers skabelonens.
function toBook(row: BookRow, state: BookState): Book {
  const setupStep = nextSetupStep(state.completed);
  const method = storyMethod(row.template);
  const template = getTemplate(row.template, row.templateVersion);
  const topics = bookTopics(template);
  const total = state.outlineChapters ?? topics.length;
  return {
    id: row.id,
    title: row.title,
    locale: row.language,
    status: row.status,
    templateId: row.template,
    templateVersion: row.templateVersion,
    setupStep,
    progress: bookProgress({
      method,
      setupStep,
      memoryMinutes: state.memoryMinutes,
      factsStatus: state.factsStatus,
      outlineStatus: state.outlineStatus,
      writing: state.writingStatus
        ? {
            status: state.writingStatus,
            done: state.chaptersWritten,
            total,
            locked: state.chaptersWritten > 0 && state.chaptersLocked === state.chaptersWritten,
          }
        : null,
      readAloud: row.readAloud,
      paid: row.paidAt !== null,
    }),
    flow: resolveFlow({ method }),
    // Lydens længde kommer, når lyden bygges. Indtil da er den 0.
    chapters: { done: state.chaptersWritten, total },
    // Et emne er fortalt, når det har mindst ét svar. Fortæl frit har ingen.
    topics:
      method === 'free'
        ? { done: 0, total: 0 }
        : {
            done: topics.filter((c) => state.answers.has(c.key)).length,
            total: topics.length,
          },
    lastAnswerAt: state.lastAnswerAt?.toISOString() ?? null,
    audioSeconds: 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// Brugeren ser kun bøger med en række i book_access, der ikke er arkiveret,
// og som ikke er slettet.
const hasAccess = (userId: string) =>
  and(
    eq(bookAccess.bookId, books.id),
    eq(bookAccess.userId, userId),
    isNull(bookAccess.archivedAt),
    isNull(books.deletedAt),
  );

// De formuleringer af en ledetråd, der passer til livsfasen.
const fitting = (options: PromptOption[], stage: LifeStage) =>
  options.filter((option) => !option.stages || option.stages.includes(stage));

@Injectable()
export class BooksService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.writing) private readonly writingQueue: Queue<WriteBookJob>,
  ) {}

  private async completedSteps(bookIds: string[]): Promise<Map<string, SetupStep[]>> {
    const completed = new Map<string, SetupStep[]>();
    if (bookIds.length === 0) return completed;
    const rows = await this.db
      .select({ bookId: bookSetupSteps.bookId, step: bookSetupSteps.step })
      .from(bookSetupSteps)
      .where(and(inArray(bookSetupSteps.bookId, bookIds), isNotNull(bookSetupSteps.completedAt)));
    for (const { bookId, step } of rows)
      completed.set(bookId, [...(completed.get(bookId) ?? []), step]);
    return completed;
  }

  /**
   * Antal svar pr. emne og det seneste svar pr. bog. Et emne er klaret, når
   * det har mindst ét svar. Hvornår et emne er dækket nok, afgør
   * interview-agenten senere (#14).
   */
  private async answerRows(bookIds: string[]) {
    const byBook = new Map<string, { answers: Map<string | null, number>; lastAt: Date | null }>();
    if (bookIds.length === 0) return byBook;
    const rows = await this.db
      .select({
        bookId: interviewSessions.bookId,
        topicKey: interviewMessages.topicKey,
        count: count(),
        lastAt: max(interviewMessages.createdAt),
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(inArray(interviewSessions.bookId, bookIds))
      .groupBy(interviewSessions.bookId, interviewMessages.topicKey);
    for (const row of rows) {
      const book = byBook.get(row.bookId) ?? { answers: new Map(), lastAt: null };
      book.answers.set(row.topicKey, row.count);
      if (row.lastAt && (!book.lastAt || row.lastAt > book.lastAt)) book.lastAt = row.lastAt;
      byBook.set(row.bookId, book);
    }
    return byBook;
  }

  // Minderne (svar uden emne) i Fortæl frit-bøger, nyeste først.
  private memoryRows(bookIds: string[]) {
    return this.db
      .select({
        bookId: interviewSessions.bookId,
        id: interviewMessages.id,
        content: interviewMessages.content,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        createdAt: interviewMessages.createdAt,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(and(inArray(interviewSessions.bookId, bookIds), isNull(interviewMessages.topicKey)))
      .orderBy(desc(interviewMessages.createdAt));
  }

  /** Fortalte minutter pr. bog. Bøger uden minder er ikke med. */
  private async toldMinutes(bookIds: string[]): Promise<Map<string, number>> {
    const told = new Map<string, number>();
    if (bookIds.length === 0) return told;
    for (const row of await this.memoryRows(bookIds))
      told.set(row.bookId, (told.get(row.bookId) ?? 0) + memoryMinutes(row));
    return told;
  }

  /** Alt det, der afgør bøgernes trin, hentet samlet. */
  private async states(bookIds: string[]): Promise<Map<string, BookState>> {
    const states = new Map<string, BookState>(
      bookIds.map((id) => [
        id,
        {
          completed: [],
          memoryMinutes: 0,
          factsStatus: null,
          outlineStatus: null,
          outlineChapters: null,
          writingStatus: null,
          chaptersWritten: 0,
          chaptersLocked: 0,
          answers: new Map(),
          lastAnswerAt: null,
        },
      ]),
    );
    if (bookIds.length === 0) return states;
    const [completed, told, answers, bibles, outlines, writings, chapters] = await Promise.all([
      this.completedSteps(bookIds),
      this.toldMinutes(bookIds),
      this.answerRows(bookIds),
      this.db
        .select({ bookId: storyBibles.bookId, status: storyBibles.status })
        .from(storyBibles)
        .where(inArray(storyBibles.bookId, bookIds)),
      this.db
        .select({
          bookId: bookOutlines.bookId,
          status: bookOutlines.status,
          proposals: bookOutlines.proposals,
          chosen: bookOutlines.chosen,
        })
        .from(bookOutlines)
        .where(inArray(bookOutlines.bookId, bookIds)),
      this.db
        .select({ bookId: bookWritings.bookId, status: bookWritings.status })
        .from(bookWritings)
        .where(inArray(bookWritings.bookId, bookIds)),
      this.db
        .select({
          bookId: bookChapters.bookId,
          count: count(),
          locked: count(bookChapters.lockedAt),
        })
        .from(bookChapters)
        .where(inArray(bookChapters.bookId, bookIds))
        .groupBy(bookChapters.bookId),
    ]);
    for (const [id, state] of states) {
      state.completed = completed.get(id) ?? [];
      state.memoryMinutes = told.get(id) ?? 0;
      state.answers = answers.get(id)?.answers ?? new Map();
      state.lastAnswerAt = answers.get(id)?.lastAt ?? null;
    }
    for (const row of bibles) states.get(row.bookId)!.factsStatus = row.status;
    for (const row of outlines) {
      const state = states.get(row.bookId)!;
      state.outlineStatus = row.status;
      if (row.chosen !== null)
        state.outlineChapters = row.proposals[row.chosen]?.chapters.length ?? null;
    }
    for (const row of writings) states.get(row.bookId)!.writingStatus = row.status;
    for (const row of chapters) {
      const state = states.get(row.bookId)!;
      state.chaptersWritten = row.count;
      state.chaptersLocked = row.locked;
    }
    return states;
  }

  async list(userId: string): Promise<Book[]> {
    const rows = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .orderBy(desc(books.updatedAt));
    const states = await this.states(rows.map((r) => r.book.id));
    return rows.map((r) => toBook(r.book, states.get(r.book.id)!));
  }

  async get(userId: string, id: string): Promise<Book> {
    const [row] = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    const states = await this.states([id]);
    return toBook(row.book, states.get(id)!);
  }

  /** Svarene fra de klarede trin, så flowet kan vise dem igen. */
  async getSetup(userId: string, id: string): Promise<BookSetup> {
    await this.get(userId, id);
    const rows = await this.db
      .select({ step: bookSetupSteps.step, answers: bookSetupSteps.answers })
      .from(bookSetupSteps)
      .where(and(eq(bookSetupSteps.bookId, id), isNotNull(bookSetupSteps.completedAt)));
    return BookSetupSchema.parse(Object.fromEntries(rows.map((r) => [r.step, r.answers])));
  }

  // Uden fødselsdag (profilen er ikke udfyldt endnu) bruges den midterste fase.
  private async lifeStage(userId: string): Promise<LifeStage> {
    const [profile] = await this.db
      .select({ birthDate: profiles.birthDate })
      .from(profiles)
      .where(eq(profiles.id, userId));
    return profile?.birthDate ? lifeStage(profile.birthDate) : 'middle';
  }

  /**
   * Vælger en formulering til bogen og gemmer valget, så brugeren ser samme
   * spørgsmål hver gang. Grundlaget er, hvor længe andre bøger med samme
   * skabelon og livsfase har fortalt under emnet. Et valg tæller med, når
   * emnet har et svar, eller når det er PROMPT_UNANSWERED_DAYS gammelt.
   */
  private async choosePrompt(
    book: Book,
    topicKey: string,
    slot: number,
    options: PromptOption[],
    stage: LifeStage,
  ): Promise<PromptOption> {
    const cutoff = new Date(Date.now() - PROMPT_UNANSWERED_DAYS * 24 * 60 * 60 * 1000);
    const rows = await this.db
      .select({
        optionKey: bookPromptChoices.optionKey,
        shown: countDistinct(bookPromptChoices.bookId),
        durationMs: sum(interviewMessages.audioDurationMs),
      })
      .from(bookPromptChoices)
      .innerJoin(books, eq(books.id, bookPromptChoices.bookId))
      .leftJoin(interviewSessions, eq(interviewSessions.bookId, bookPromptChoices.bookId))
      .leftJoin(
        interviewMessages,
        and(
          eq(interviewMessages.sessionId, interviewSessions.id),
          eq(interviewMessages.topicKey, bookPromptChoices.topicKey),
        ),
      )
      .where(
        and(
          eq(books.template, book.templateId),
          eq(bookPromptChoices.topicKey, topicKey),
          eq(bookPromptChoices.slot, slot),
          eq(bookPromptChoices.lifeStage, stage),
          or(isNotNull(interviewMessages.id), lt(bookPromptChoices.createdAt, cutoff)),
        ),
      )
      .groupBy(bookPromptChoices.optionKey);
    const stats = new Map<string, PromptStats>(
      rows.map((r) => [
        r.optionKey,
        { shown: r.shown, minutes: Number(r.durationMs ?? 0) / 60_000 },
      ]),
    );
    const option = choosePrompt(options, stats);
    // To samtidige kald må ikke give hver sin formulering: den første vinder.
    const [saved] = await this.db
      .insert(bookPromptChoices)
      .values({ bookId: book.id, topicKey, slot, optionKey: option.key, lifeStage: stage })
      .onConflictDoNothing()
      .returning();
    if (saved) return option;
    const [winner] = await this.db
      .select({ optionKey: bookPromptChoices.optionKey })
      .from(bookPromptChoices)
      .where(
        and(
          eq(bookPromptChoices.bookId, book.id),
          eq(bookPromptChoices.topicKey, topicKey),
          eq(bookPromptChoices.slot, slot),
        ),
      );
    return options.find((o) => o.key === winner?.optionKey) ?? option;
  }

  /**
   * Oversigten "Din historie": emnerne fra bogens skabelon. Titler og ledende
   * spørgsmål er på appens sprog, når det sendes med, ellers på bogens.
   */
  async getStory(userId: string, id: string, locale?: Locale): Promise<BookStory> {
    const book = await this.get(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    const answers = (await this.answerRows([id])).get(id)?.answers ?? new Map();
    const stage = await this.lifeStage(userId);
    const chosen = await this.db
      .select()
      .from(bookPromptChoices)
      .where(eq(bookPromptChoices.bookId, id));
    const topics: BookStory['topics'] = [];
    for (const topic of bookTopics(template)) {
      // Hovedspørgsmålet har plads 0 og ledetrådene pladserne efter. Uden
      // hovedspørgsmål (version 1) starter ledetrådene på 0.
      const slots: TemplatePrompt[] = topic.question
        ? [topic.question, ...topic.prompts]
        : topic.prompts;
      const texts: string[] = [];
      for (const [slot, prompt] of slots.entries()) {
        if (!Array.isArray(prompt)) {
          texts.push(prompt[locale ?? book.locale]);
          continue;
        }
        const options = fitting(prompt, stage);
        const stored = chosen.find((c) => c.topicKey === topic.key && c.slot === slot);
        const option =
          options.length === 1
            ? options[0]!
            : (options.find((o) => o.key === stored?.optionKey) ??
              (await this.choosePrompt(book, topic.key, slot, options, stage)));
        texts.push(option.text[locale ?? book.locale]);
      }
      topics.push({
        key: topic.key,
        title: topic.title[locale ?? book.locale],
        question: topic.question ? texts.shift()! : null,
        prompts: texts,
        status: answers.has(topic.key) ? 'done' : 'todo',
      });
    }
    return {
      topics,
      answerCount: [...answers.values()].reduce((sum, n) => sum + n, 0),
    };
  }

  /** Minderne i en Fortæl frit-bog og hvor meget der er fortalt i alt. */
  async getMemories(userId: string, id: string): Promise<BookMemories> {
    await this.get(userId, id);
    const rows = await this.memoryRows([id]);
    const memories = rows.map((row) => ({
      id: row.id,
      kind: row.audioPath ? ('voice' as const) : ('text' as const),
      minutes: memoryMinutes(row),
      createdAt: row.createdAt.toISOString(),
    }));
    return {
      memories,
      minutes: memories.reduce((sum, memory) => sum + memory.minutes, 0),
      minimumMinutes: FREE_TALK_MINIMUM_MINUTES,
    };
  }

  // Bogen oprettes, når brugeren har valgt bogtype, så det trin er klaret med
  // det samme. Titlen er skabelonens navn på brugerens sprog, indtil brugeren
  // omdøber bogen.
  async create(userId: string, input: CreateBook): Promise<Book> {
    const template = getLatestTemplate(input.templateId);
    const id = await this.db.transaction(async (tx) => {
      const [profile] = await tx
        .select({ locale: profiles.locale })
        .from(profiles)
        .where(eq(profiles.id, userId));
      if (!profile) throw new NotFoundException();
      const [book] = await tx
        .insert(books)
        .values({
          creatorId: userId,
          title: template.name[profile.locale],
          template: template.id,
          templateVersion: template.version,
          language: profile.locale,
        })
        .returning({ id: books.id });
      await tx.insert(bookAccess).values({ bookId: book!.id, userId, role: 'creator' });
      // Har brugeren indløst en gave, der ikke er brugt, er bogen betalt og
      // springer betalingsmuren over (docs/DOMAIN.md, "Gavekort").
      const [gift] = await tx
        .select({ id: giftCards.id })
        .from(giftCards)
        .where(and(eq(giftCards.redeemedBy, userId), isNull(giftCards.bookId)))
        .limit(1)
        .for('update');
      if (gift) {
        await tx.update(giftCards).set({ bookId: book!.id }).where(eq(giftCards.id, gift.id));
        await tx.update(books).set({ paidAt: new Date() }).where(eq(books.id, book!.id));
      }
      await tx.insert(bookSetupSteps).values({
        bookId: book!.id,
        step: 'type',
        answers: { templateId: template.id },
        completedAt: new Date(),
      });
      return book!.id;
    });
    return this.get(userId, id);
  }

  // Gemmer svarene og markerer trinnet som klaret. Man kan gemme et trin, man
  // har nået, også et tidligere, men ikke springe frem eller ændre opsætningen,
  // når den er færdig. Bogtypen er også bogens skabelon, så den skrives begge
  // steder: svaret til AI'en, skabelonen til skrivningen.
  async saveSetupStep(userId: string, id: string, input: SaveSetupStep): Promise<Book> {
    const book = await this.get(userId, id);
    if (book.setupStep === null) throw new ConflictException('Setup is already complete');
    if (SETUP_STEPS.indexOf(input.step) > SETUP_STEPS.indexOf(book.setupStep)) {
      throw new ConflictException(`Step ${input.step} is not reached yet`);
    }
    await this.db.transaction(async (tx) => {
      const now = new Date();
      await tx
        .insert(bookSetupSteps)
        .values({ bookId: id, step: input.step, answers: input.answers, completedAt: now })
        .onConflictDoUpdate({
          target: [bookSetupSteps.bookId, bookSetupSteps.step],
          set: { answers: input.answers, completedAt: now },
        });
      const template = input.step === 'type' ? getLatestTemplate(input.answers.templateId) : null;
      await tx
        .update(books)
        .set(
          template && template.id !== book.templateId
            ? {
                template: template.id,
                templateVersion: template.version,
                title: template.name[book.locale],
              }
            : { updatedAt: now },
        )
        .where(eq(books.id, id));
    });
    return this.get(userId, id);
  }

  // Kun skaberen kan omdøbe bogen.
  async rename(userId: string, id: string, input: RenameBook): Promise<Book> {
    const [row] = await this.db
      .select({ role: bookAccess.role })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    if (row.role !== 'creator') throw new ForbiddenException('Only the creator can rename a book');
    await this.db.update(books).set({ title: input.title }).where(eq(books.id, id));
    return this.get(userId, id);
  }

  // Kun skaberen kan slette bogen. Den skjules straks for alle med adgang, og
  // workeren sletter den helt efter DELETED_BOOK_PURGE_DAYS.
  async delete(userId: string, id: string): Promise<void> {
    const [row] = await this.db
      .select({ role: bookAccess.role })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    if (row.role !== 'creator') throw new ForbiddenException('Only the creator can delete a book');
    await this.db.update(books).set({ deletedAt: new Date() }).where(eq(books.id, id));
  }

  /**
   * Starter skrivningen af bogen (docs/BOOK_PIPELINE.md, fase 4). Kaldes, når
   * dispositionen er valgt, og igen, når skrivningen er fejlet. Kun én ad
   * gangen. Allerede skrevne kapitler skrives ikke igen.
   */
  async startWriting(bookId: string): Promise<void> {
    const started = await this.db
      .insert(bookWritings)
      .values({ bookId, status: 'writing' })
      .onConflictDoUpdate({
        target: bookWritings.bookId,
        set: { status: 'writing', error: null },
        setWhere: eq(bookWritings.status, 'failed'),
      })
      .returning({ bookId: bookWritings.bookId });
    if (started.length === 0) throw new ConflictException('The book is already being written');
    await this.writingQueue.add(
      'write-book',
      { bookId },
      { attempts: 3, backoff: { type: 'exponential', delay: 60_000 }, removeOnComplete: true },
    );
  }

  /** Nyt forsøg, når skrivningen er fejlet. Dispositionen skal være valgt. */
  async retryWriting(userId: string, id: string): Promise<void> {
    await this.get(userId, id);
    const [outline] = await this.db
      .select({ status: bookOutlines.status })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, id));
    if (outline?.status !== 'chosen') throw new ConflictException('No outline is chosen');
    await this.startWriting(id);
  }
}
