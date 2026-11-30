import {
  bookPromptChoices,
  books,
  bookSetupSteps,
  interviewMessages,
  interviewSessions,
  profiles,
  questions,
  questionTranslations,
  storyFacts,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { bookTopics, getTemplate } from '@storvify/prompts';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { promptSlot, type StoredTopics } from '@storvify/shared';
import type { Answer, LabelledFact } from './steps';

/** Det, AI-trinnene skal vide om en bog, hentet fra databasen. */
export async function loadBook(db: Db, bookId: string) {
  const [book] = await db
    .select({
      language: books.language,
      template: books.template,
      templateVersion: books.templateVersion,
      extraPages: books.extraPages,
      narrator: profiles.name,
    })
    .from(books)
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(eq(books.id, bookId));
  if (!book) return null;
  const template = getTemplate(book.template, book.templateVersion);
  // Emnerne fra opsætningen, når bogtypen lader brugeren vælge dem.
  const [setup] = await db
    .select({ answers: bookSetupSteps.answers })
    .from(bookSetupSteps)
    .where(and(eq(bookSetupSteps.bookId, bookId), eq(bookSetupSteps.step, 'topics')));
  // Med måden, emnerne fortælles på, så hvert emne får sit eget katalog.
  const chosen = setup ? (setup.answers as StoredTopics) : undefined;
  // Formuleringerne, bogen fik af emnernes hovedspørgsmål.
  const choices = await db
    .select({
      topicKey: bookPromptChoices.topicKey,
      slot: bookPromptChoices.slot,
      optionKey: bookPromptChoices.optionKey,
    })
    .from(bookPromptChoices)
    .where(eq(bookPromptChoices.bookId, bookId));
  return {
    ...book,
    narrator: book.narrator ?? '',
    // Bogens emner i rækkefølge, som titler på bogens sprog, med
    // hovedspørgsmålene, som de blev stillet.
    topics: bookTopics(template, chosen).map((c) => ({
      key: c.key,
      title: c.title[book.language],
      followUpMinutes: c.followUpMinutes ?? null,
      questions: (c.questions ?? []).map((question, q) => {
        if (!Array.isArray(question)) return question[book.language];
        const stored = choices.find((x) => x.topicKey === c.key && x.slot === promptSlot(q));
        return (question.find((o) => o.key === stored?.optionKey) ?? question[0]!).text[book.language];
      }),
    })),
  };
}
export type LoadedBook = NonNullable<Awaited<ReturnType<typeof loadBook>>>;

/** Alle transskriberede svar og minder i rækkefølge, mærket S1, S2 … */
export async function loadAnswers(db: Db, book: LoadedBook, bookId: string): Promise<Answer[]> {
  const rows = await db
    .select({
      id: interviewMessages.id,
      topicKey: interviewMessages.topicKey,
      content: interviewMessages.content,
      question: topicFollowUps.text,
      questionIndex: interviewMessages.questionIndex,
      reserve: sql<string | null>`coalesce(${questionTranslations.text}, ${questions.text})`,
    })
    .from(interviewMessages)
    .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
    .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
    .leftJoin(questions, eq(questions.id, interviewMessages.reserveQuestionId))
    .leftJoin(
      questionTranslations,
      and(
        eq(questionTranslations.questionId, questions.id),
        eq(questionTranslations.locale, book.language),
      ),
    )
    .where(and(eq(interviewSessions.bookId, bookId), isNotNull(interviewMessages.content)))
    .orderBy(asc(interviewMessages.createdAt));
  const topics = new Map(book.topics.map((t) => [t.key, t]));
  return rows.map((row, i) => {
    const topic = row.topicKey ? topics.get(row.topicKey) : undefined;
    return {
      id: row.id,
      label: `S${i + 1}`,
      topic: topic?.title ?? null,
      // Det opfølgende spørgsmål eller reservespørgsmålet, ellers det
      // hovedspørgsmål, svaret er givet til.
      question: row.question ?? row.reserve ?? topic?.questions[row.questionIndex ?? 0] ?? null,
      content: row.content ?? '',
    };
  });
}

/** Bogens fakta i rækkefølge, mærket F1, F2 … */
export async function loadFacts(db: Db, bookId: string): Promise<LabelledFact[]> {
  const rows = await db
    .select({
      id: storyFacts.id,
      kind: storyFacts.kind,
      value: storyFacts.value,
      detail: storyFacts.detail,
      sourceMessageIds: storyFacts.sourceMessageIds,
    })
    .from(storyFacts)
    .where(eq(storyFacts.bookId, bookId))
    .orderBy(asc(storyFacts.createdAt));
  return rows.map((row, i) => ({ ...row, label: `F${i + 1}` }));
}
