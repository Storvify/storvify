import {
  books,
  bookSetupSteps,
  interviewMessages,
  interviewSessions,
  profiles,
  storyFacts,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { bookTopics, getTemplate } from '@storvify/prompts';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import type { SetupAnswers } from '@storvify/shared';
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
  const chosen = setup ? (setup.answers as SetupAnswers['topics']).topics : undefined;
  return {
    ...book,
    narrator: book.narrator ?? '',
    // Bogens emner i rækkefølge, som titler på bogens sprog.
    topics: bookTopics(template, chosen).map((c) => ({
      key: c.key,
      title: c.title[book.language],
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
    })
    .from(interviewMessages)
    .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
    .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
    .where(and(eq(interviewSessions.bookId, bookId), isNotNull(interviewMessages.content)))
    .orderBy(asc(interviewMessages.createdAt));
  const titles = new Map(book.topics.map((t) => [t.key, t.title]));
  return rows.map((row, i) => ({
    id: row.id,
    label: `S${i + 1}`,
    topic: row.topicKey ? (titles.get(row.topicKey) ?? null) : null,
    question: row.question,
    content: row.content ?? '',
  }));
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
