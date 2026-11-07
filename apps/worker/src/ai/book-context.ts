import {
  books,
  interviewMessages,
  interviewSessions,
  profiles,
  storyFacts,
  type Db,
} from '@storvify/db';
import { getTemplate } from '@storvify/prompts';
import { and, asc, eq, isNotNull } from 'drizzle-orm';

/**
 * Det, AI-kaldene i workeren læser om en bog. Svarene mærkes [S1], [S2] … og
 * fakta [F1], [F2] …, så modellen henviser til korte mærker i stedet for
 * uuid'er, og koden kan slå mærkerne op igen.
 */
export async function loadBook(db: Db, bookId: string) {
  const [book] = await db
    .select({
      language: books.language,
      template: books.template,
      templateVersion: books.templateVersion,
      narrator: profiles.name,
    })
    .from(books)
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(eq(books.id, bookId));
  return book ? { ...book, narrator: book.narrator ?? '' } : null;
}
export type LoadedBook = NonNullable<Awaited<ReturnType<typeof loadBook>>>;

/** Alle transskriberede svar og minder i rækkefølge, mærket S1, S2 … */
export async function loadAnswers(db: Db, book: LoadedBook, bookId: string) {
  const rows = await db
    .select({
      id: interviewMessages.id,
      topicKey: interviewMessages.topicKey,
      content: interviewMessages.content,
    })
    .from(interviewMessages)
    .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
    .where(and(eq(interviewSessions.bookId, bookId), isNotNull(interviewMessages.content)))
    .orderBy(asc(interviewMessages.createdAt));
  const topics = new Map(
    getTemplate(book.template, book.templateVersion).chapters.map((c) => [
      c.key,
      c.title[book.language],
    ]),
  );
  const answers = rows.map((row, i) => ({
    ...row,
    content: row.content ?? '',
    label: `S${i + 1}`,
  }));
  return {
    answers,
    byLabel: new Map(answers.map((a) => [a.label, a])),
    text: answers
      .map((a) => {
        const topic = a.topicKey ? topics.get(a.topicKey) : undefined;
        return `[${a.label}]${topic ? ` (${topic})` : ''}\n${a.content}`;
      })
      .join('\n\n'),
  };
}

/** Bogens fakta i rækkefølge, mærket F1, F2 … */
export async function loadFacts(db: Db, bookId: string) {
  const rows = await db
    .select({
      id: storyFacts.id,
      kind: storyFacts.kind,
      value: storyFacts.value,
      detail: storyFacts.detail,
      quote: storyFacts.quote,
      sourceMessageIds: storyFacts.sourceMessageIds,
    })
    .from(storyFacts)
    .where(eq(storyFacts.bookId, bookId))
    .orderBy(asc(storyFacts.createdAt));
  const facts = rows.map((row, i) => ({ ...row, label: `F${i + 1}` }));
  return {
    facts,
    byLabel: new Map(facts.map((f) => [f.label, f])),
    byId: new Map(facts.map((f) => [f.id, f])),
    text: facts
      .map((f) => `[${f.label}] (${f.kind}) ${f.value}${f.detail ? `: ${f.detail}` : ''}`)
      .join('\n'),
  };
}
