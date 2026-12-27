import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import type { Db } from './client';
import {
  audioTracks, bookAccess, bookChapters, bookHandovers, bookHeirs, bookInvites, bookOutlines, bookPayers,
  bookPromptChoices, books, bookSetupSteps, bookWritings, chapterReports, chapterRequests, contentIdeas, followUpReports, generationJobs,
  interviewSessions, marketingConsents, memoryGaps, posts, profiles, storyBibles, storyFacts, topicFollowUps,
} from './schema';

export type NewHandover = { bookId: string; toUserId: string; consentVersion: string };

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Fortællerens råmateriale. Det følger aldrig med til den nye ejer. Opslag og
 * idéer om bogen slettes også, som når en bog slettes: samtykket til dem var
 * fortællerens.
 */
export const HANDOVER_DELETES = [
  audioTracks, bookHandovers, bookHeirs, bookInvites, bookOutlines, bookPayers, bookPromptChoices, bookSetupSteps, bookWritings,
  contentIdeas, followUpReports, generationJobs, interviewSessions, marketingConsents, memoryGaps, posts,
  storyBibles, storyFacts, topicFollowUps,
];

/** Bogen selv, familiens adgang, og rækker med kun tal og id'er. */
export const HANDOVER_KEEPS = ['ai_usage', 'book_access', 'book_chapters', 'chapter_audio', 'gift_cards', 'orders'];

/**
 * Afgør overdragelser fra konti lukket før `cutoff`. Har modtageren sagt ja og
 * stadig adgang og en åben konto, skifter bogen ejer. Ellers får den kontoens
 * tidspunkt i deleted_at og slettes af den oprydning, der kører lige efter.
 */
export async function settleHandovers(db: Db, cutoff: Date): Promise<{ handedOver: number; deleted: number }> {
  const due = await db
    .select({ bookId: bookHandovers.bookId, narrator: books.creatorId })
    .from(bookHandovers)
    .innerJoin(books, eq(books.id, bookHandovers.bookId))
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(lt(profiles.closedAt, cutoff));
  const result = { handedOver: 0, deleted: 0 };
  for (const { bookId, narrator } of due) {
    await db.transaction(async (tx) => {
      const [heir] = await tx
        .select({ id: bookHandovers.toUserId, acceptedAt: bookHandovers.acceptedAt })
        .from(bookHandovers)
        .innerJoin(profiles, and(eq(profiles.id, bookHandovers.toUserId), isNull(profiles.closedAt)))
        .innerJoin(
          bookAccess,
          and(eq(bookAccess.bookId, bookHandovers.bookId), eq(bookAccess.userId, bookHandovers.toUserId)),
        )
        .where(eq(bookHandovers.bookId, bookId));
      if (heir?.acceptedAt) {
        await handOver(tx, bookId, narrator, heir.id);
        result.handedOver += 1;
        return;
      }
      const [owner] = await tx.select({ closedAt: profiles.closedAt }).from(profiles).where(eq(profiles.id, narrator));
      await tx.update(books).set({ deletedAt: owner!.closedAt }).where(eq(books.id, bookId));
      await tx.delete(bookHandovers).where(eq(bookHandovers.bookId, bookId));
      result.deleted += 1;
    });
  }
  return result;
}

async function handOver(tx: Tx, bookId: string, narrator: string, heir: string): Promise<void> {
  const chapters = tx.select({ id: bookChapters.id }).from(bookChapters).where(eq(bookChapters.bookId, bookId));
  await tx.delete(chapterRequests).where(inArray(chapterRequests.chapterId, chapters));
  await tx.delete(chapterReports).where(inArray(chapterReports.chapterId, chapters));
  for (const table of HANDOVER_DELETES) await tx.delete(table).where(eq(table.bookId, bookId));
  // Fundene fra faktatjekket citerer svarene.
  await tx.update(bookChapters).set({ issues: [] }).where(eq(bookChapters.bookId, bookId));
  await tx.delete(bookAccess).where(and(eq(bookAccess.bookId, bookId), eq(bookAccess.userId, narrator)));
  await tx
    .update(books)
    .set({ creatorId: heir, handedOverAt: new Date(), recipientInfo: null })
    .where(eq(books.id, bookId));
}
