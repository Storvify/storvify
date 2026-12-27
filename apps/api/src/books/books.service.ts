import { randomBytes } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  bookAccess,
  bookChapters,
  bookOutlines,
  chapterAudio,
  bookPromptChoices,
  bookWritings,
  books,
  bookSetupSteps,
  interviewMessages,
  interviewSessions,
  profiles,
  questions,
  questionTranslations,
  startBookWriting,
  storyBibles,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import {
  bookTopics,
  fitsStage,
  getLatestTemplate,
  getTemplate,
  suggestedTopics,
  type BookTemplate,
  type ChosenTopics,
  type PromptOption,
  type TemplatePrompt,
} from '@storvify/prompts';
import {
  answersEditable,
  BOOK_CODE_ALPHABET,
  BOOK_CODE_LENGTH,
  BookSetupSchema,
  bookProgress,
  choosePrompt,
  promptSlot,
  questionVariables,
  nextCoverColor,
  nextSetupStep,
  QUEUES,
  JOB_NAMES,
  WRITE_BOOK_JOB,
  resolveFlow,
  storyMethod,
  memoryMinutes,
  enoughForBook,
  nextInCycle,
  bookMinutes,
  topicEnoughMinutes,
  TOPIC_QUESTIONS,
  DEFAULT_TOPIC_SHAPE,
  switchTopicShape,
  topicShape,
  lifeStage,
  PROMPT_UNANSWERED_DAYS,
  SETUP_STEPS,
  type Book,
  type BookRole,
  type BookMemories,
  type BookSetup,
  type BookStory,
  type BookTemplateId,
  type BookTopics,
  type CreateBook,
  type LifeStage,
  type Locale,
  type RenameBook,
  type SaveSetupStep,
  type SentBookStage,
  type UpdateBookCover,
  type SetupAnswers,
  type StoredTopics,
  type TopicShape,
  type SetupStep,
  type UpdateTopics,
  type OutlineStatus,
  type PromptStats,
  type StoryBibleStatus,
  type WriteBookJob,
  type WritingStatus,
  ownsBook,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  max,
  ne,
  notInArray,
  or,
  sql,
  sum,
  type SQL,
} from 'drizzle-orm';
import { AnalyticsService } from '../analytics/analytics.service';
import { DB } from '../db/db.module';
import { enqueue } from '../queues/enqueue';

type BookRow = typeof books.$inferSelect;

// Højst så mange nye bøger pr. bruger det seneste døgn, slettede med. Bøger er
// gratis at oprette, og hver kan nå kapitel 1 (op til loftet pr. bog i
// workeren), så loftet holder den samlede AI-pris pr. konto nede.
export const BOOKS_PER_DAY = 20;

// En tilfældig kode til bogens adresse. 32 tegn, så hver byte giver ét tegn
// uden skævhed. Et sammenfald rammer den unikke constraint; med 10^12 koder
// sker det ikke i praksis.
function newBookCode(): string {
  return Array.from(randomBytes(BOOK_CODE_LENGTH), (byte) => BOOK_CODE_ALPHABET[byte % 32]).join(
    '',
  );
}

// Det, der afgør en bogs trin og fremskridt, hentet samlet for flere bøger.
interface BookState {
  completed: SetupStep[];
  // Emnerne fra opsætningen, eller null før de er valgt og i bogtyper uden katalog.
  topics: ChosenTopics | null;
  memoryMinutes: number;
  factsStatus: StoryBibleStatus | null;
  outlineStatus: OutlineStatus | null;
  // Kapitler i den valgte disposition, eller null før der er valgt.
  outlineChapters: number | null;
  writingStatus: WritingStatus | null;
  chaptersWritten: number;
  // Kapitler, brugeren har godkendt og dermed låst. Alle låses på én gang.
  chaptersLocked: number;
  // Oplæsningen af hele bogen: kapitler med rækker i chapter_audio, dem med
  // færdig lyd og deres samlede længde i ms. 0 rækker: ingen oplæsning.
  audioTotal: number;
  audioReady: number;
  // Kapitler med et afvist afsnit, der venter på brugeren.
  audioBlocked: number;
  audioMs: number;
  // Antal svar pr. emne (null er minder i Fortæl frit) og det seneste svar.
  answers: Map<string | null, number>;
  lastAnswerAt: Date | null;
}

// Næste trin udledes af de klarede trin i book_setup_steps. Flowet følger af
// bogtypen (docs/BOOK_FLOWS.md). Kapitlerne er dispositionens, når den er
// valgt, og ellers skabelonens.
function toBook(row: BookRow, role: BookRole, state: BookState, userId?: string, ownerName: string | null = null): Book {
  const method = storyMethod(row.template);
  const template = getTemplate(row.template, row.templateVersion);
  const setupStep = nextSetupStep(setupSteps(template), state.completed);
  const topics = bookTopics(template, state.topics ?? undefined);
  const total = row.handedOverAt ? state.chaptersWritten : (state.outlineChapters ?? topics.length);
  const keeper = row.handedOverAt !== null && role === 'recipient' && row.creatorId === userId;
  return {
    id: row.id,
    role,
    keeper,
    sharedBy: ownsBook({ role, keeper }) ? null : ownerName,
    code: row.code,
    title: row.title,
    coverColor: row.coverColor,
    locale: row.language,
    status: row.status,
    templateId: row.template,
    templateVersion: row.templateVersion,
    extraPages: row.extraPages,
    setupStep,
    // Svar og disposition er slettet, når bogen er givet videre, så trinnet kan
    // ikke regnes ud af dem.
    progress: row.handedOverAt
      ? { stage: 'ready', percent: 100, actor: 'user' }
      : bookProgress({
          method,
          setupStep,
          memoryMinutes: state.memoryMinutes,
          extraPages: row.extraPages,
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
          audio:
            state.audioTotal > 0
              ? { done: state.audioReady, total: state.audioTotal, blocked: state.audioBlocked }
              : null,
        }),
    flow: resolveFlow({ method }),
    chapters: { done: state.chaptersWritten, total },
    // Et emne er fortalt, når det har mindst ét svar med indhold (answerRows).
    // Fortæl frit har ingen.
    topics:
      method === 'free'
        ? { done: 0, total: 0 }
        : {
            done: topics.filter((c) => state.answers.has(c.key)).length,
            total: topics.length,
          },
    lastAnswerAt: state.lastAnswerAt?.toISOString() ?? null,
    // Lydens længde: kapitlerne, der er læst op.
    audioSeconds: Math.round(state.audioMs / 1000),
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

// En modtager (køberen af gaven, familien) ser først bogen, når den er
// færdig, så ingen følger med, mens den bliver fortalt (docs/DOMAIN.md,
// "Adgang til en bog").
const visible = (book: Book) => book.role === 'creator' || book.progress.stage === 'ready';

// De formuleringer af en ledetråd, der passer til livsfasen.
const fitting = (options: PromptOption[], stage: LifeStage) =>
  options.filter((option) => fitsStage(option, stage));

// Bogens trin i opsætningen. Emnerne vælges kun, når skabelonen har et katalog
// eller perioder at vælge imellem.
const setupSteps = (template: BookTemplate): SetupStep[] =>
  template.choice || template.period ? ['type', 'topics'] : ['type'];

// Den formulering, et emne viser: bogens gemte valg, ellers den første, der passer.
function questionText(
  question: TemplatePrompt,
  stage: LifeStage,
  stored: string | undefined,
  locale: Locale,
): string {
  if (!Array.isArray(question)) return question[locale];
  const options = fitting(question, stage);
  return (options.find((o) => o.key === stored) ?? options[0]!).text[locale];
}

@Injectable()
export class BooksService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.writing) private readonly writingQueue: Queue<WriteBookJob>,
    private readonly analytics: AnalyticsService,
  ) {}

  // De klarede trin pr. bog og de valgte emner.
  private async setupRows(bookIds: string[]) {
    const setup = new Map<string, { completed: SetupStep[]; topics: StoredTopics | null }>();
    if (bookIds.length === 0) return setup;
    const rows = await this.db
      .select({
        bookId: bookSetupSteps.bookId,
        step: bookSetupSteps.step,
        answers: bookSetupSteps.answers,
      })
      .from(bookSetupSteps)
      .where(and(inArray(bookSetupSteps.bookId, bookIds), isNotNull(bookSetupSteps.completedAt)));
    for (const { bookId, step, answers } of rows) {
      const book = setup.get(bookId) ?? { completed: [], topics: null };
      book.completed.push(step);
      // Sammen med emnerne står måden, de fortælles på (StoredTopicShapes).
      if (step === 'topics') book.topics = answers as StoredTopics;
      setup.set(bookId, book);
    }
    return setup;
  }

  /** Emnerne fra opsætningen, eller undefined før de er valgt (bookTopics). */
  async chosenTopics(bookId: string): Promise<StoredTopics | undefined> {
    return (await this.setupRows([bookId])).get(bookId)?.topics ?? undefined;
  }

  /**
   * Antal svar pr. emne og det seneste svar pr. bog. Et emne er klaret, når
   * det har mindst ét svar med indhold: tekst, eller et lydsvar, der stadig
   * skrives ned. En tavs optagelse bliver til tom tekst og tæller ikke, og det
   * gør et afsnit, brugeren har slettet, heller ikke. Hvornår et emne er dækket
   * nok, afgør interview-agenten senere (#14).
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
      .where(
        and(
          inArray(interviewSessions.bookId, bookIds),
          or(
            and(isNull(interviewMessages.content), isNull(interviewMessages.audioDeletedAt)),
            ne(sql`btrim(${interviewMessages.content})`, ''),
          ),
        ),
      )
      .groupBy(interviewSessions.bookId, interviewMessages.topicKey);
    for (const row of rows) {
      const book = byBook.get(row.bookId) ?? { answers: new Map(), lastAt: null };
      book.answers.set(row.topicKey, row.count);
      if (row.lastAt && (!book.lastAt || row.lastAt > book.lastAt)) book.lastAt = row.lastAt;
      byBook.set(row.bookId, book);
    }
    return byBook;
  }

  /**
   * Fortalte minutter pr. emne i en guidet bog, talt som minder. Samme svar
   * tæller som i answerRows: tekst med indhold, eller lyd, der skrives ned.
   */
  private async topicMinutes(bookId: string): Promise<Map<string, number>> {
    const rows = await this.db
      .select({
        topicKey: interviewMessages.topicKey,
        content: interviewMessages.content,
        durationMs: interviewMessages.audioDurationMs,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(
        and(
          eq(interviewSessions.bookId, bookId),
          isNotNull(interviewMessages.topicKey),
          or(
            and(isNull(interviewMessages.content), isNull(interviewMessages.audioDeletedAt)),
            ne(sql`btrim(${interviewMessages.content})`, ''),
          ),
        ),
      );
    const minutes = new Map<string, number>();
    for (const row of rows) {
      minutes.set(row.topicKey!, (minutes.get(row.topicKey!) ?? 0) + memoryMinutes(row));
    }
    return minutes;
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
        unclearAt: interviewMessages.unclearAt,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(and(inArray(interviewSessions.bookId, bookIds), isNull(interviewMessages.topicKey)))
      .orderBy(desc(interviewMessages.createdAt));
  }

  /**
   * Det fortalte i minutter pr. emne, også emner uden svar (0). Fortæl frit er
   * ét emne med alle minderne. Købsboksen anbefaler længden ud fra det
   * (recommendedPages).
   */
  async toldMinutesPerTopic(bookId: string): Promise<number[]> {
    const [book] = await this.db
      .select({ template: books.template, templateVersion: books.templateVersion })
      .from(books)
      .where(eq(books.id, bookId));
    if (!book) throw new NotFoundException();
    if (storyMethod(book.template) === 'free') {
      return [(await this.toldMinutes([bookId])).get(bookId) ?? 0];
    }
    const template = getTemplate(book.template, book.templateVersion);
    const minutes = await this.topicMinutes(bookId);
    return bookTopics(template, await this.chosenTopics(bookId)).map(
      (topic) => minutes.get(topic.key) ?? 0,
    );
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
          topics: null,
          memoryMinutes: 0,
          factsStatus: null,
          outlineStatus: null,
          outlineChapters: null,
          writingStatus: null,
          chaptersWritten: 0,
          chaptersLocked: 0,
          audioTotal: 0,
          audioReady: 0,
          audioBlocked: 0,
          audioMs: 0,
          answers: new Map(),
          lastAnswerAt: null,
        },
      ]),
    );
    if (bookIds.length === 0) return states;
    const [setup, told, answers, bibles, outlines, writings, chapters, audio] = await Promise.all([
      this.setupRows(bookIds),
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
      this.db
        .select({
          bookId: chapterAudio.bookId,
          total: count(),
          ready: sql<number>`count(*) filter (where ${chapterAudio.status} = 'ready')`.mapWith(Number),
          blocked: sql<number>`count(*) filter (where ${chapterAudio.blockedParagraphIds} <> '[]'::jsonb)`.mapWith(Number),
          ms: sql<number>`coalesce(sum(${chapterAudio.durationMs}) filter (where ${chapterAudio.status} = 'ready'), 0)`.mapWith(
            Number,
          ),
        })
        .from(chapterAudio)
        .where(inArray(chapterAudio.bookId, bookIds))
        .groupBy(chapterAudio.bookId),
    ]);
    for (const [id, state] of states) {
      state.completed = setup.get(id)?.completed ?? [];
      state.topics = setup.get(id)?.topics ?? null;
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
    for (const row of audio) {
      const state = states.get(row.bookId)!;
      state.audioTotal = row.total;
      state.audioReady = row.ready;
      state.audioBlocked = row.blocked;
      state.audioMs = row.ms;
    }
    return states;
  }

  async list(userId: string): Promise<Book[]> {
    const rows = await this.db
      .select({ book: books, role: bookAccess.role, ownerName: profiles.name })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .leftJoin(profiles, eq(profiles.id, books.creatorId))
      // Biblioteket viser den nyeste bog først efter oprettelse, ikke efter seneste ændring.
      .orderBy(desc(books.createdAt));
    const states = await this.states(rows.map((r) => r.book.id));
    const list = rows.map((r) => ({ row: r.book, book: toBook(r.book, r.role, states.get(r.book.id)!, userId, r.ownerName) }));
    await Promise.all(list.map(({ row, book }) => this.trackStage(userId, row, book)));
    return list.map(({ book }) => book).filter(visible);
  }

  /** Færdige bøger, brugeren ejer, dem familien kan se. */
  async readyBookIds(userId: string): Promise<string[]> {
    return (await this.list(userId))
      .filter((book) => ownsBook(book) && book.progress.stage === 'ready')
      .map((book) => book.id);
  }

  // Trinnet for hver bog, der ikke er slettet, til admins analytics. Udregnes
  // som for brugeren, så tallene er de samme som i appen.
  async allStages(
    where?: SQL,
  ): Promise<{ template: string; stage: SentBookStage; paid: boolean }[]> {
    const rows = await this.db.select().from(books).where(and(isNull(books.deletedAt), where));
    const states = await this.states(rows.map((row) => row.id));
    return rows.map((row) => ({
      template: row.template,
      stage: toBook(row, 'creator', states.get(row.id)!).progress.stage,
      paid: row.paidAt !== null,
    }));
  }

  async get(userId: string, id: string): Promise<Book> {
    const [row] = await this.db
      .select({ book: books, role: bookAccess.role, ownerName: profiles.name })
      .from(books)
      .innerJoin(bookAccess, hasAccess(userId))
      .leftJoin(profiles, eq(profiles.id, books.creatorId))
      .where(eq(books.id, id));
    if (!row) throw new NotFoundException(`Book ${id} not found`);
    const states = await this.states([id]);
    const book = toBook(row.book, row.role, states.get(id)!, userId, row.ownerName);
    if (!visible(book)) throw new NotFoundException(`Book ${id} not found`);
    await this.trackStage(userId, row.book, book);
    return book;
  }

  // Bogens trin måles server-side (PROJECT.md): én hændelse, når skaberens bog
  // har nået et nyt trin. Trinnet udregnes kun her, så et skift, workeren laver,
  // måles, næste gang bogen hentes. Den betingede opdatering giver én hændelse,
  // også når to requests kommer samtidig. updated_at røres ikke, så bogen ikke
  // rykker op i listen.
  private async trackStage(userId: string, row: BookRow, book: Book) {
    const stage = book.progress.stage;
    if (book.role !== 'creator' || stage === 'unknown' || row.trackedStage === stage) return;
    const [changed] = await this.db
      .update(books)
      .set({ trackedStage: stage, updatedAt: sql`${books.updatedAt}` })
      .where(and(eq(books.id, row.id), sql`${books.trackedStage} is distinct from ${stage}`))
      .returning({ id: books.id });
    if (changed) await this.analytics.capture(userId, 'book_stage_reached', { stage, template: row.template });
  }

  /**
   * Bogen for den, der laver den. Alt, der ændrer bogen, starter et AI-kald
   * eller viser råmaterialet (svar, fakta, disposition), kræver skaberen. En
   * modtager kan kun læse og lytte (get, kapitlerne og lyden).
   */
  async getAsCreator(userId: string, id: string): Promise<Book> {
    const book = await this.get(userId, id);
    if (book.role !== 'creator') throw new ForbiddenException('Only the creator can do this');
    return book;
  }

  /** Bogen for den, der ejer den: skaberen, eller den, bogen er givet videre til. */
  async getAsOwner(userId: string, id: string): Promise<Book> {
    const book = await this.get(userId, id);
    if (!ownsBook(book)) throw new ForbiddenException('Only the owner can do this');
    return book;
  }

  /** Svarene fra de klarede trin, så flowet kan vise dem igen. */
  async getSetup(userId: string, id: string): Promise<BookSetup> {
    await this.getAsCreator(userId, id);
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
          // Kun svar på det hovedspørgsmål, pladsen hører til: opfølgninger
          // får folk til at fortælle mere, uanset formuleringen. Ledetrådene
          // hører til det første. Et svar på et reservespørgsmål er ikke
          // et svar på formuleringen.
          isNull(interviewMessages.followUpId),
          isNull(interviewMessages.reserveQuestionId),
          slot < 0
            ? eq(interviewMessages.questionIndex, -slot)
            : or(isNull(interviewMessages.questionIndex), eq(interviewMessages.questionIndex, 0)),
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
    // Et gemt valg, der ikke længere passer (formuleringen er fjernet, eller
    // alderen er en anden), skiftes ud, så bogen beholder den nye.
    const [saved] = await this.db
      .insert(bookPromptChoices)
      .values({ bookId: book.id, topicKey, slot, optionKey: option.key, lifeStage: stage })
      .onConflictDoUpdate({
        target: [bookPromptChoices.bookId, bookPromptChoices.topicKey, bookPromptChoices.slot],
        set: { optionKey: option.key, lifeStage: stage },
        setWhere: notInArray(
          bookPromptChoices.optionKey,
          options.map((o) => o.key),
        ),
      })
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
    const book = await this.getAsCreator(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    const answers = (await this.answerRows([id])).get(id)?.answers ?? new Map();
    const stage = await this.lifeStage(userId);
    const chosen = await this.db
      .select()
      .from(bookPromptChoices)
      .where(eq(bookPromptChoices.bookId, id));
    const topicsChosen = await this.chosenTopics(id);
    const list = bookTopics(template, topicsChosen);
    const minutes = await this.topicMinutes(id);
    const editable = template.choice !== undefined && answersEditable(book);
    // Emnernes åbne opfølgende spørgsmål, uddybende før nyt spor. Kun mens
    // der fortælles: derefter er der intet at svare på.
    const followUps = answersEditable(book)
      ? await this.db
          .select({
            id: topicFollowUps.id,
            topicKey: topicFollowUps.topicKey,
            kind: topicFollowUps.kind,
            text: topicFollowUps.text,
            prompts: topicFollowUps.prompts,
          })
          .from(topicFollowUps)
          .where(and(eq(topicFollowUps.bookId, id), eq(topicFollowUps.status, 'open')))
          .orderBy(asc(topicFollowUps.kind), asc(topicFollowUps.createdAt))
      : [];
    const mains = await this.answeredMains(id);
    const lang = locale ?? book.locale;
    // Reservespørgsmålene fra banken, kun mens der fortælles. De er skrevet
    // til katalogets tre faste hovedspørgsmål, så en bog med underemner
    // (`template.open`, "Hele mit liv" fra version 4) får dem ikke: dér
    // skifter man måde at fortælle på i stedet for spørgsmål.
    const reserves = answersEditable(book) && !template.open
      ? await this.reserveQuestions(
          list.map((topic) => topic.key),
          lang,
        )
      : [];
    // Formuleringen på en plads: bogens gemte valg, ellers vælges og gemmes en.
    const pick = async (topicKey: string, slot: number, options: PromptOption[]) =>
      options.length === 1
        ? options[0]!
        : (options.find(
            (o) => o.key === chosen.find((c) => c.topicKey === topicKey && c.slot === slot)?.optionKey,
          ) ?? (await this.choosePrompt(book, topicKey, slot, options, stage)));
    const topicGoal = topicEnoughMinutes(book.templateId, list.length, book.extraPages);
    const topics: BookStory['topics'] = [];
    for (const topic of list) {
      // Ledetrådene har pladserne efter det første hovedspørgsmål. Uden
      // hovedspørgsmål (version 1) starter de på 0.
      const texts: string[] = [];
      for (const [i, prompt] of topic.prompts.entries()) {
        texts.push(
          Array.isArray(prompt)
            ? (await pick(topic.key, topic.questions ? i + 1 : i, fitting(prompt, stage))).text[lang]
            : prompt[lang],
        );
      }
      // Hovedspørgsmålene i rækkefølge med den valgte formulering. Har den
      // sine egne ledetråde, erstatter de emnets. Et spørgsmål uden svar kan
      // byttes til en anden formulering.
      const told = mains.get(topic.key) ?? new Set<number>();
      const mainQuestions: BookStory['topics'][number]['mainQuestions'] = [];
      for (const [q, question] of (topic.questions ?? []).entries()) {
        if (!Array.isArray(question)) {
          mainQuestions.push({ text: question[lang], subtopic: null, prompts: texts, options: [], reserves: [] });
          continue;
        }
        const options = fitting(question, stage);
        const option = await pick(topic.key, promptSlot(q), options);
        mainQuestions.push({
          reserves: told.has(q)
            ? []
            : reserves
                .filter((r) => r.topicKey === topic.key && r.topicQuestion === q)
                .map(({ id, text, prompts }) => ({ id, text, prompts })),
          text: option.text[lang],
          subtopic: option.subtopic?.[lang] ?? null,
          prompts: option.prompts?.map((p) => p[lang]) ?? texts,
          options:
            editable && !told.has(q) && options.length > 1
              ? options.map((o) => ({
                  key: o.key,
                  question: o.text[lang],
                  prompts: (o.prompts ?? topic.prompts).flatMap((p) => (Array.isArray(p) ? [] : p[lang])),
                }))
              : [],
        });
      }
      // Uden hovedspørgsmål viser appen "Fortæl om <titel>".
      if (mainQuestions.length === 0) {
        mainQuestions.push({ text: null, subtopic: null, prompts: texts, options: [], reserves: [] });
      }
      const first = mainQuestions[0]!;
      const open = editable && !answers.has(topic.key);
      // Hovedspørgsmålene stilles i rækkefølge, og de opfølgende kommer først
      // bagefter, så de aldrig står imellem dem, og kun når der ikke er
      // fortalt nok under emnet til bogen (topicEnoughMinutes, samme mål som
      // ringen i "Dine svar"). Har emnet færre hovedspørgsmål end trin (ingen
      // i bogtyper uden katalog, ét i et åbent emne og i brugerens egen
      // periode), er de opfølgende emnets næste trin, så dér vises de, uanset
      // hvor meget der er fortalt.
      const mainCount = topic.questions?.length ?? 0;
      const showFollowUps =
        told.size >= mainCount &&
        (mainCount < TOPIC_QUESTIONS || (minutes.get(topic.key) ?? 0) < topicGoal);
      topics.push({
        key: topic.key,
        title: topic.title[lang],
        question: first.text,
        prompts: first.prompts,
        status: answers.has(topic.key) ? 'done' : 'todo',
        skippable: open && list.length > template.choice!.min,
        swappable: open && first.options.length > 0,
        questions: open ? first.options : [],
        followUps: followUps
          .filter((question) => showFollowUps && question.topicKey === topic.key)
          .map(({ id, kind, text, prompts }) => ({ id, kind, text, prompts })),
        followUpMinutes: topic.followUpMinutes ?? null,
        ideas: topic.ideas ?? false,
        shape: template.open ? topicShape(topicsChosen, topic.key) : null,
        mainQuestions,
      });
    }
    return {
      topics,
      answerCount: [...answers.values()].reduce((sum, n) => sum + n, 0),
      enough: enoughForBook(
        book.templateId,
        topics.map((topic) => ({
          told: topic.status === 'done',
          minutes: minutes.get(topic.key) ?? 0,
        })),
        book.extraPages,
      ),
      editable,
      full: template.choice !== undefined && list.length >= template.choice.max,
      // Måden kan skiftes, når bogen har begge kataloger og er i interviewet.
      shape:
        template.open && topicsChosen && answersEditable(book)
          ? (topicsChosen.shape ?? DEFAULT_TOPIC_SHAPE)
          : null,
    };
  }

  /**
   * Bogen skifter måde at fortælle på (docs/STORY_FLOW.md, "To måder at
   * fortælle på"). Det gælder emnerne uden svar. Et emne med svar låses til
   * den måde, det har, for svarene er gemt med spørgsmålets nummer, så de
   * ellers ville stå under et andet spørgsmål end det, der blev stillet.
   */
  async setTopicShape(
    userId: string,
    id: string,
    shape: TopicShape,
    locale?: Locale,
  ): Promise<BookStory> {
    const book = await this.getAsCreator(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    const chosen = await this.chosenTopics(id);
    if (!template.open || !chosen || !answersEditable(book)) {
      throw new ConflictException('The way of telling can only be changed during the interview');
    }
    const answers: StoredTopics = {
      ...chosen,
      ...switchTopicShape(chosen, shape, await this.answeredTopics(id)),
    };
    await this.db.transaction(async (tx) => {
      await tx
        .update(bookSetupSteps)
        .set({ answers })
        .where(and(eq(bookSetupSteps.bookId, id), eq(bookSetupSteps.step, 'topics')));
      await tx.update(books).set({ updatedAt: new Date() }).where(eq(books.id, id));
    });
    return this.getStory(userId, id, locale);
  }

  /**
   * Emnekataloget for bogen, til opsætningen og "Ret emner": de emner, der
   * passer til livsfasen, og dem, der allerede har svar. Før emnerne er valgt,
   * er forslagene markeret.
   */
  async getTopics(userId: string, id: string, locale?: Locale): Promise<BookTopics> {
    const book = await this.getAsCreator(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    if (template.period) {
      const setup = await this.getSetup(userId, id);
      // Perioden vælges kun i opsætningen: kapitlerne bygger på den.
      return this.periods(template, await this.lifeStage(userId), locale ?? book.locale, {
        chosen: setup.topics,
        editable: book.setupStep === 'topics',
      });
    }
    if (!template.choice) throw new NotFoundException(`Book ${id} has no topics to choose`);
    const stage = await this.lifeStage(userId);
    const [setup, answers, questions] = await Promise.all([
      this.getSetup(userId, id),
      this.answerRows([id]),
      this.db
        .select({ topicKey: bookPromptChoices.topicKey, optionKey: bookPromptChoices.optionKey })
        .from(bookPromptChoices)
        .where(and(eq(bookPromptChoices.bookId, id), eq(bookPromptChoices.slot, 0))),
    ]);
    const answered = new Set(answers.get(id)?.answers.keys());
    const selected = setup.topics?.topics ?? suggestedTopics(template, stage);
    return {
      kind: 'topics',
      fixed: [],
      ownTitle: null,
      mode: setup.topics?.mode ?? null,
      min: template.choice.min,
      max: template.choice.max,
      editable: book.setupStep === 'topics' || answersEditable(book),
      order: [...selected],
      topics: this.catalog(template, stage, locale ?? book.locale, {
        selected,
        answered,
        optionKey: (key) => questions.find((q) => q.topicKey === key)?.optionKey,
      }),
    };
  }

  /**
   * Emnekataloget for en bogtype, før bogen findes: opsætningen opretter
   * først bogen, når emnerne er valgt. Forslagene er valgt. En bogtype uden
   * katalog giver 404, og så har opsætningen kun bogtypen.
   */
  async getTemplateTopics(
    userId: string,
    templateId: BookTemplateId,
    locale: Locale,
  ): Promise<BookTopics> {
    const template = getLatestTemplate(templateId);
    if (template.period) {
      return this.periods(template, await this.lifeStage(userId), locale, { editable: true });
    }
    if (!template.choice) throw new NotFoundException(`Book type ${templateId} has no topics`);
    const stage = await this.lifeStage(userId);
    const selected = suggestedTopics(template, stage);
    return {
      kind: 'topics',
      fixed: [],
      ownTitle: null,
      mode: null,
      min: template.choice.min,
      max: template.choice.max,
      editable: true,
      order: [...selected],
      topics: this.catalog(template, stage, locale, {
        selected,
        answered: new Set(),
        optionKey: () => undefined,
      }),
    };
  }

  // Kataloget som det vises: de emner, der passer til livsfasen, og dem med svar.
  private catalog(
    template: BookTemplate,
    stage: LifeStage,
    locale: Locale,
    {
      selected,
      answered,
      optionKey,
    }: {
      selected: readonly string[];
      answered: ReadonlySet<string | null>;
      optionKey: (topicKey: string) => string | undefined;
    },
  ): BookTopics['topics'] {
    const suggested = suggestedTopics(template, stage);
    return template.chapters
      .filter((topic) => fitsStage(topic, stage) || answered.has(topic.key))
      .map((topic) => ({
        key: topic.key,
        title: topic.title[locale],
        question: topic.questions?.[0]
          ? questionText(topic.questions[0], stage, optionKey(topic.key), locale)
          : topic.title[locale],
        group: topic.group ?? null,
        selected: selected.includes(topic.key),
        suggested: suggested.includes(topic.key),
        answered: answered.has(topic.key),
      }));
  }

  // Perioderne, når bogen handler om én periode: dem, der passer til
  // livsfasen, og de faste kapitler, der følger efter. Brugerens egen periode
  // står ikke i listen; appen viser den som sit eget valg.
  private periods(
    template: BookTemplate,
    stage: LifeStage,
    locale: Locale,
    { chosen, editable }: { chosen?: SetupAnswers['topics']; editable: boolean },
  ): BookTopics {
    const { periods, fixed, titles } = template.period!;
    const selected = chosen?.topics[0];
    const chapter = (key: string) => template.chapters.find((topic) => topic.key === key)!;
    return {
      kind: 'period',
      // Med titlerne pr. periode, så "Bogens indhold" skifter, mens man vælger.
      fixed: fixed.map((key) => ({
        key,
        title: chapter(key).title[locale],
        periods: Object.fromEntries(
          periods.flatMap((period) => {
            const title = titles?.[period]?.[key];
            return title ? [[period, title[locale]]] : [];
          }),
        ),
      })),
      ownTitle: chosen?.ownTitle ?? null,
      mode: chosen?.mode ?? null,
      min: 1,
      max: 1,
      editable,
      order: selected ? [selected] : [],
      topics: periods
        .map(chapter)
        .filter((topic) => fitsStage(topic, stage) || topic.key === selected)
        .map((topic) => ({
          key: topic.key,
          title: topic.title[locale],
          question: topic.questions?.[0]
            ? questionText(topic.questions[0], stage, undefined, locale)
            : topic.title[locale],
          group: null,
          selected: topic.key === selected,
          suggested: false,
          answered: false,
        })),
    };
  }

  // Én periode fra listen, der passer til livsfasen, eller brugerens egen
  // med et navn. Bogens emner bliver perioden og de faste kapitler.
  private choosePeriod(
    template: BookTemplate,
    stage: LifeStage,
    input: SetupAnswers['topics'],
  ): SetupAnswers['topics'] {
    const { periods, own, fixed } = template.period!;
    if (input.topics.length !== 1) throw new BadRequestException('Choose one period');
    const key = input.topics[0]!;
    if (key === own) {
      if (!input.ownTitle) throw new BadRequestException('Your own period needs a name');
      return { mode: 'custom', topics: [key, ...fixed], ownTitle: input.ownTitle };
    }
    const topic = template.chapters.find((item) => item.key === key);
    if (!periods.includes(key) || !topic || !fitsStage(topic, stage)) {
      throw new BadRequestException('Unknown period');
    }
    return { mode: 'custom', topics: [key, ...fixed] };
  }

  // Emnerne fra opsætningen. "Hjælp mig på vej" vælger emnerne her, så
  // forslaget kun står ét sted. Rækkefølgen er brugerens, når de har lagt
  // forslagene i en anden orden.
  private async chooseTopics(
    userId: string,
    template: BookTemplate,
    input: SetupAnswers['topics'],
  ): Promise<SetupAnswers['topics']> {
    if (template.period) return this.choosePeriod(template, await this.lifeStage(userId), input);
    if (!template.choice) throw new BadRequestException('The book has no topics to choose');
    const stage = await this.lifeStage(userId);
    return {
      mode: input.mode,
      topics:
        input.mode === 'suggested'
          ? inOrder(suggestedTopics(template, stage), input.topics)
          : this.checkTopics(template, stage, input.topics, new Set()),
    };
  }

  /**
   * Tjekker et emnevalg mod skabelonen og giver nøglerne i brugerens
   * rækkefølge, som bliver bogens. Et emne med svar må ikke fravælges, og det
   * må blive, selvom det ikke længere passer til livsfasen.
   */
  private checkTopics(
    template: BookTemplate,
    stage: LifeStage,
    keys: readonly string[],
    answered: ReadonlySet<string>,
  ): string[] {
    if (!template.choice) throw new BadRequestException('The book has no topics to choose');
    const wanted = new Set(keys);
    if (wanted.size !== keys.length) throw new BadRequestException('A topic is chosen twice');
    const known = template.chapters.filter(
      (topic) => wanted.has(topic.key) && (fitsStage(topic, stage) || answered.has(topic.key)),
    );
    if (known.length !== wanted.size) throw new BadRequestException('Unknown topic');
    if ([...answered].some((key) => !wanted.has(key))) {
      throw new ConflictException('A topic with answers cannot be removed');
    }
    const { min, max } = template.choice;
    if (known.length < min || known.length > max) {
      throw new BadRequestException(`Choose between ${min} and ${max} topics`);
    }
    return [...keys];
  }

  /**
   * Bankens reservespørgsmål til emnerne på sproget, i den rækkefølge de blev
   * lagt ind. Et spørgsmål uden tekst på sproget eller med variabler (som
   * interviewet ikke udfylder her) springes over.
   */
  private async reserveQuestions(topicKeys: string[], locale: Locale) {
    if (topicKeys.length === 0) return [];
    const rows = await this.db
      .select({
        id: questions.id,
        topicKey: questions.topicKey,
        topicQuestion: questions.topicQuestion,
        locale: questions.locale,
        text: questions.text,
        prompts: questions.prompts,
        translation: questionTranslations.text,
        translationPrompts: questionTranslations.prompts,
      })
      .from(questions)
      .leftJoin(
        questionTranslations,
        and(eq(questionTranslations.questionId, questions.id), eq(questionTranslations.locale, locale)),
      )
      .where(and(inArray(questions.topicKey, topicKeys), isNull(questions.archivedAt)))
      .orderBy(asc(questions.createdAt), asc(questions.text));
    return rows.flatMap((row) => {
      const source = row.locale === locale;
      const text = source ? row.text : row.translation;
      // Ledetrådene på sproget. Mangler de, viser appen faste.
      const prompts = (source ? row.prompts : row.translationPrompts) ?? [];
      return text && questionVariables(text).length === 0
        ? [{ id: row.id, topicKey: row.topicKey, topicQuestion: row.topicQuestion, text, prompts }]
        : [];
    });
  }

  /**
   * De hovedspørgsmål pr. emne, der har svar (0 er det første). Samme svar
   * tæller som i answerRows. Et svar uden nummer hører til det første.
   */
  private async answeredMains(bookId: string): Promise<Map<string, Set<number>>> {
    const rows = await this.db
      .selectDistinct({
        topicKey: interviewMessages.topicKey,
        question: sql<number>`coalesce(${interviewMessages.questionIndex}, 0)`.mapWith(Number),
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(
        and(
          eq(interviewSessions.bookId, bookId),
          isNull(interviewMessages.followUpId),
          or(
            and(isNull(interviewMessages.content), isNull(interviewMessages.audioDeletedAt)),
            ne(sql`btrim(${interviewMessages.content})`, ''),
          ),
        ),
      );
    const byTopic = new Map<string, Set<number>>();
    for (const row of rows) {
      if (row.topicKey === null) continue;
      byTopic.set(row.topicKey, (byTopic.get(row.topicKey) ?? new Set()).add(row.question));
    }
    return byTopic;
  }

  // De emner i bogen, der har svar.
  private async answeredTopics(id: string): Promise<Set<string>> {
    const answers = (await this.answerRows([id])).get(id)?.answers ?? new Map();
    return new Set([...answers.keys()].filter((key): key is string => key !== null));
  }

  /**
   * Retter bogens emner, mens den er i interviewet ("Ret emner" og "Spring
   * emnet over"). Et fravalgt emne mister sit valg af formulering, så det ikke
   * tæller med i udvælgelsen.
   */
  async updateTopics(
    userId: string,
    id: string,
    input: UpdateTopics,
    locale?: Locale,
  ): Promise<BookTopics> {
    const book = await this.getAsCreator(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    if (!template.choice || !answersEditable(book)) {
      throw new ConflictException('Topics can only be changed during the interview');
    }
    const stage = await this.lifeStage(userId);
    const topics = this.checkTopics(template, stage, input.topics, await this.answeredTopics(id));
    // Måden at fortælle på står sammen med emnerne og følger med, når de rettes.
    const { shape, topicShapes } = (await this.chosenTopics(id)) ?? {};
    const answers: StoredTopics = {
      mode: 'custom',
      topics,
      ...(shape && { shape }),
      ...(topicShapes && { topicShapes }),
    };
    await this.db.transaction(async (tx) => {
      await tx
        .insert(bookSetupSteps)
        .values({ bookId: id, step: 'topics', answers, completedAt: new Date() })
        .onConflictDoUpdate({
          target: [bookSetupSteps.bookId, bookSetupSteps.step],
          set: { answers },
        });
      await tx
        .delete(bookPromptChoices)
        .where(
          and(eq(bookPromptChoices.bookId, id), notInArray(bookPromptChoices.topicKey, topics)),
        );
      await tx.update(books).set({ updatedAt: new Date() }).where(eq(books.id, id));
    });
    return this.getTopics(userId, id, locale);
  }

  /**
   * Bytter et af emnets hovedspørgsmål (question, 0 er det første) til en
   * anden formulering, der passer til livsfasen. Kun før spørgsmålet har
   * svar, så svarene hører til det spørgsmål, der blev stillet.
   */
  async swapQuestion(
    userId: string,
    id: string,
    topicKey: string,
    optionKey?: string,
    question = 0,
  ): Promise<void> {
    const book = await this.getAsCreator(userId, id);
    const template = getTemplate(book.templateId, book.templateVersion);
    if (!answersEditable(book)) {
      throw new ConflictException('Questions can only be changed during the interview');
    }
    const topic = bookTopics(template, await this.chosenTopics(id)).find((t) => t.key === topicKey);
    const asked = topic?.questions?.[question];
    if (!Array.isArray(asked)) {
      throw new NotFoundException(`Topic ${topicKey} has no question ${question} to swap`);
    }
    if ((await this.answeredMains(id)).get(topicKey)?.has(question)) {
      throw new ConflictException('The question already has answers');
    }
    const stage = await this.lifeStage(userId);
    const options = fitting(asked, stage);
    const slot = promptSlot(question);
    if (options.length < 2) throw new ConflictException('The topic has only one question');
    const [current] = await this.db
      .select({ optionKey: bookPromptChoices.optionKey })
      .from(bookPromptChoices)
      .where(
        and(
          eq(bookPromptChoices.bookId, id),
          eq(bookPromptChoices.topicKey, topicKey),
          eq(bookPromptChoices.slot, slot),
        ),
      );
    // Den, fortælleren har valgt på listen, eller (fra en ældre app) den næste.
    const next = optionKey
      ? options.find((o) => o.key === optionKey)
      : nextInCycle(options, options.findIndex((o) => o.key === current?.optionKey));
    if (!next) throw new BadRequestException(`Unknown question ${optionKey}`);
    await this.db
      .insert(bookPromptChoices)
      .values({ bookId: id, topicKey, slot, optionKey: next.key, lifeStage: stage })
      .onConflictDoUpdate({
        target: [bookPromptChoices.bookId, bookPromptChoices.topicKey, bookPromptChoices.slot],
        set: { optionKey: next.key, lifeStage: stage },
      });
  }

  /** Minderne i en Fortæl frit-bog og hvor meget der er fortalt i alt. */
  async getMemories(userId: string, id: string): Promise<BookMemories> {
    const book = await this.getAsCreator(userId, id);
    const rows = await this.memoryRows([id]);
    const memories = rows.map((row) => ({
      id: row.id,
      kind: row.audioPath ? ('voice' as const) : ('text' as const),
      minutes: memoryMinutes(row),
      createdAt: row.createdAt.toISOString(),
      unclear: row.unclearAt !== null,
    }));
    return {
      memories,
      minutes: memories.reduce((sum, memory) => sum + memory.minutes, 0),
      // En gave med ekstra sider kræver mere fortalt.
      minimumMinutes: bookMinutes('free', book.extraPages),
    };
  }

  // Bogen oprettes, når opsætningen er færdig: med bogtypen og, for bogtyper
  // med et emnekatalog, emnerne, så begge trin er klaret med det samme. Uden
  // emner står bogen på emnetrinnet; det bruger apps fra før, der oprettede
  // bogen efter bogtypen. Titlen er skabelonens navn på brugerens sprog,
  // indtil brugeren omdøber bogen.
  async create(userId: string, input: CreateBook): Promise<Book> {
    const [recent] = await this.db
      .select({ count: count() })
      .from(books)
      .where(and(eq(books.creatorId, userId), gt(books.createdAt, sql`now() - interval '1 day'`)));
    if ((recent?.count ?? 0) >= BOOKS_PER_DAY) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    const template = getLatestTemplate(input.templateId);
    const topics = input.topics && (await this.chooseTopics(userId, template, input.topics));
    const id = await this.db.transaction(async (tx) => {
      const [profile] = await tx
        .select({ locale: profiles.locale })
        .from(profiles)
        .where(eq(profiles.id, userId));
      if (!profile) throw new NotFoundException();
      // Omslaget får den næste farve efter skaberens andre bøger, som ikke er slettet.
      const [created] = await tx
        .select({ count: count() })
        .from(books)
        .where(and(eq(books.creatorId, userId), isNull(books.deletedAt)));
      const [book] = await tx
        .insert(books)
        .values({
          creatorId: userId,
          code: newBookCode(),
          title: template.name[profile.locale],
          coverColor: nextCoverColor(created?.count ?? 0),
          template: template.id,
          templateVersion: template.version,
          language: profile.locale,
        })
        .returning({ id: books.id });
      await tx.insert(bookAccess).values({ bookId: book!.id, userId, role: 'creator' });
      const completedAt = new Date();
      await tx
        .insert(bookSetupSteps)
        .values([
          { bookId: book!.id, step: 'type', answers: { templateId: template.id }, completedAt },
          ...(topics
            ? [{ bookId: book!.id, step: 'topics' as const, answers: topics, completedAt }]
            : []),
        ]);
      return book!.id;
    });
    return this.get(userId, id);
  }

  // Gemmer svarene og markerer trinnet som klaret. Man kan gemme et trin, man
  // har nået, også et tidligere, men ikke springe frem eller ændre opsætningen,
  // når den er færdig. Bogtypen er også bogens skabelon, så den skrives begge
  // steder: svaret til AI'en, skabelonen til skrivningen.
  async saveSetupStep(userId: string, id: string, input: SaveSetupStep): Promise<Book> {
    const book = await this.getAsCreator(userId, id);
    if (book.setupStep === null) throw new ConflictException('Setup is already complete');
    if (SETUP_STEPS.indexOf(input.step) > SETUP_STEPS.indexOf(book.setupStep)) {
      throw new ConflictException(`Step ${input.step} is not reached yet`);
    }
    const answers: SetupAnswers[SetupStep] =
      input.step === 'topics'
        ? await this.chooseTopics(
            userId,
            getTemplate(book.templateId, book.templateVersion),
            input.answers,
          )
        : input.answers;
    await this.db.transaction(async (tx) => {
      const now = new Date();
      await tx
        .insert(bookSetupSteps)
        .values({ bookId: id, step: input.step, answers, completedAt: now })
        .onConflictDoUpdate({
          target: [bookSetupSteps.bookId, bookSetupSteps.step],
          set: { answers, completedAt: now },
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

  // Kun skaberen kan skifte omslagets farve.
  async updateCover(userId: string, id: string, input: UpdateBookCover): Promise<Book> {
    await this.getAsCreator(userId, id);
    await this.db.update(books).set({ coverColor: input.coverColor }).where(eq(books.id, id));
    return this.get(userId, id);
  }

  // Kun ejeren kan slette bogen. Den skjules straks for alle med adgang, og
  // workeren sletter den helt efter DELETED_BOOK_PURGE_DAYS.
  async delete(userId: string, id: string): Promise<void> {
    await this.getAsOwner(userId, id);
    await this.db.update(books).set({ deletedAt: new Date() }).where(eq(books.id, id));
  }

  /**
   * Starter skrivningen af bogen (docs/BOOK_PIPELINE.md, fase 4). Kaldes, når
   * dispositionen er valgt, og igen, når skrivningen er fejlet. Kun én ad
   * gangen. Allerede skrevne kapitler skrives ikke igen.
   */
  async startWriting(bookId: string): Promise<void> {
    if (!(await startBookWriting(this.db, bookId))) {
      throw new ConflictException('The book is already being written');
    }
    await this.writingQueue.add(JOB_NAMES.writeBook, { bookId }, WRITE_BOOK_JOB);
  }

  /**
   * Skriver resten af bogen efter købet (docs/DOMAIN.md, betalingsmuren).
   * Før købet stopper skrivningen efter kapitel 1. Kaldes af Stripe-webhooken.
   * Job-id'et gør et dobbelt kald harmløst, og workeren springer skrevne
   * kapitler og en færdig bog over. Er skrivningen fejlet, er det et nyt forsøg.
   */
  async continueWriting(bookId: string): Promise<void> {
    const [writing] = await this.db
      .update(bookWritings)
      .set({ status: 'writing', error: null })
      .where(and(eq(bookWritings.bookId, bookId), ne(bookWritings.status, 'written')))
      .returning({ bookId: bookWritings.bookId });
    if (!writing) return;
    await enqueue(
      this.writingQueue.add(JOB_NAMES.writeBook, { bookId }, { ...WRITE_BOOK_JOB, jobId: `write-rest_${bookId}` }),
    );
  }

  /** Nyt forsøg, når skrivningen er fejlet. Dispositionen skal være valgt. */
  async retryWriting(userId: string, id: string): Promise<void> {
    await this.getAsCreator(userId, id);
    const [outline] = await this.db
      .select({ status: bookOutlines.status })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, id));
    if (outline?.status !== 'chosen') throw new ConflictException('No outline is chosen');
    await this.startWriting(id);
  }
}

/**
 * Forslagene i den rækkefølge, brugeren har lagt dem i. Er `order` ikke de
 * samme emner, gælder forslagenes egen rækkefølge.
 */
function inOrder(suggested: string[], order: readonly string[]): string[] {
  const same = order.length === suggested.length && suggested.every((key) => order.includes(key));
  return same ? [...order] : suggested;
}
