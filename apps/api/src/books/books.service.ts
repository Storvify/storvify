import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import {
  bookAccess,
  bookOutlines,
  books,
  bookSetupSteps,
  interviewMessages,
  interviewSessions,
  profiles,
  storyBibles,
  type Db,
} from '@storvify/db';
import { getLatestTemplate, getTemplate } from '@storvify/prompts';
import {
  BookSetupSchema,
  bookProgress,
  nextSetupStep,
  QUEUES,
  resolveFlow,
  storyMethod,
  memoryMinutes,
  FREE_TALK_MINIMUM_MINUTES,
  SETUP_STEPS,
  type Book,
  type BookMemories,
  type BookSetup,
  type BookStory,
  type CreateBook,
  type Locale,
  type SaveSetupStep,
  type SetupStep,
  type OutlineStatus,
  type StoryBibleStatus,
  type WriteChapterJob,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, count, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import { DB } from '../db/db.module';

type BookRow = typeof books.$inferSelect;

// Næste trin udledes af de klarede trin i book_setup_steps. Flowet følger af
// bogtypen (docs/BOOK_FLOWS.md).
function toBook(
  row: BookRow,
  completed: SetupStep[],
  memoryMinutes: number,
  factsStatus: StoryBibleStatus | null,
  outlineStatus: OutlineStatus | null,
): Book {
  const setupStep = nextSetupStep(completed);
  const method = storyMethod(row.template);
  return {
    id: row.id,
    title: row.title,
    locale: row.language,
    status: row.status,
    templateId: row.template,
    templateVersion: row.templateVersion,
    setupStep,
    progress: bookProgress({ method, setupStep, memoryMinutes, factsStatus, outlineStatus }),
    flow: resolveFlow({ method }),
    // Færdige kapitler og lydens længde kommer fra interviewet og lyden, når
    // de bygges. Indtil da er de 0.
    chapters: { done: 0, total: getTemplate(row.template, row.templateVersion).chapters.length },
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

@Injectable()
export class BooksService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.writing) private readonly writingQueue: Queue<WriteChapterJob>,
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

  /** Status for bøgernes story bible. Bøger uden er ikke med. */
  private async factsStatuses(bookIds: string[]): Promise<Map<string, StoryBibleStatus>> {
    if (bookIds.length === 0) return new Map();
    const rows = await this.db
      .select({ bookId: storyBibles.bookId, status: storyBibles.status })
      .from(storyBibles)
      .where(inArray(storyBibles.bookId, bookIds));
    return new Map(rows.map((row) => [row.bookId, row.status]));
  }

  /** Status for bøgernes disposition. Bøger uden er ikke med. */
  private async outlineStatuses(bookIds: string[]): Promise<Map<string, OutlineStatus>> {
    if (bookIds.length === 0) return new Map();
    const rows = await this.db
      .select({ bookId: bookOutlines.bookId, status: bookOutlines.status })
      .from(bookOutlines)
      .where(inArray(bookOutlines.bookId, bookIds));
    return new Map(rows.map((row) => [row.bookId, row.status]));
  }

  async list(userId: string): Promise<Book[]> {
    const rows = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .orderBy(desc(books.updatedAt));
    const ids = rows.map((r) => r.book.id);
    const completed = await this.completedSteps(ids);
    const told = await this.toldMinutes(ids);
    const facts = await this.factsStatuses(ids);
    const outlines = await this.outlineStatuses(ids);
    return rows.map((r) =>
      toBook(
        r.book,
        completed.get(r.book.id) ?? [],
        told.get(r.book.id) ?? 0,
        facts.get(r.book.id) ?? null,
        outlines.get(r.book.id) ?? null,
      ),
    );
  }

  async get(userId: string, id: string): Promise<Book> {
    const [row] = await this.db
      .select({ book: books })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    const completed = await this.completedSteps([id]);
    const told = await this.toldMinutes([id]);
    const facts = await this.factsStatuses([id]);
    const outlines = await this.outlineStatuses([id]);
    return toBook(
      row.book,
      completed.get(id) ?? [],
      told.get(id) ?? 0,
      facts.get(id) ?? null,
      outlines.get(id) ?? null,
    );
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

  /**
   * Oversigten "Din historie": emnerne fra bogens skabelon. Titler og ledende
   * spørgsmål er på appens sprog, når det sendes med, ellers på bogens.
   */
  async getStory(userId: string, id: string, locale?: Locale): Promise<BookStory> {
    const book = await this.get(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    // Et emne er klaret, når det har mindst ét svar. Hvornår et emne er dækket
    // nok, afgør interview-agenten senere (#14).
    const answers = await this.db
      .select({ topicKey: interviewMessages.topicKey, count: count() })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(eq(interviewSessions.bookId, id))
      .groupBy(interviewMessages.topicKey);
    const answered = new Set(answers.map((row) => row.topicKey));
    return {
      topics: template.chapters.map((chapter) => ({
        key: chapter.key,
        title: chapter.title[locale ?? book.locale],
        prompts: chapter.prompts[locale ?? book.locale],
        status: answered.has(chapter.key) ? 'done' : 'todo',
      })),
      answerCount: answers.reduce((sum, row) => sum + row.count, 0),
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
  // det samme. Titlen er skabelonens navn på brugerens sprog, indtil den kan
  // ændres.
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

  // En Fortæl frit-bog kan først skrives, når der er fortalt nok. Dens kapitler
  // findes ikke i skabelonen, men skal findes af AI'en ud fra minderne, og det
  // er ikke bygget endnu (docs/STORY_FLOW.md).
  async enqueueWriting(userId: string, id: string): Promise<void> {
    const book = await this.get(userId, id);
    if (storyMethod(book.templateId) === 'free') {
      const { minutes, minimumMinutes } = await this.getMemories(userId, id);
      if (minutes < minimumMinutes) {
        throw new ConflictException(
          `Not enough told yet: ${Math.floor(minutes)} of ${minimumMinutes} min`,
        );
      }
      throw new NotImplementedException('Writing a free book is not built yet');
    }
    const template = getTemplate(book.templateId, book.templateVersion);
    await this.writingQueue.addBulk(
      template.chapters.map((chapter) => ({
        name: 'write-chapter',
        data: { bookId: book.id, chapterKey: chapter.key },
      })),
    );
    await this.db.update(books).set({ status: 'writing' }).where(eq(books.id, id));
  }
}
