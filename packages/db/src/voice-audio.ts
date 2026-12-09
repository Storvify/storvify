import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Db } from './client';
import { books, interviewMessages, interviewSessions } from './schema';

/**
 * Lydsvar, der stadig ligger i Storage, fra alle brugerens bøger undtagen
 * slettede. Stemmeprøven klippes af dem (worker), og api'en tjekker, om der
 * er lyd nok til den.
 */
export async function liveAudioAnswers(db: Db, userId: string) {
  const rows = await db
    .select({
      id: interviewMessages.id,
      audioPath: interviewMessages.audioPath,
      durationMs: interviewMessages.audioDurationMs,
      transcribed: sql<boolean>`${interviewMessages.content} is not null`,
    })
    .from(interviewMessages)
    .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
    .innerJoin(books, eq(books.id, interviewSessions.bookId))
    .where(
      and(
        eq(books.creatorId, userId),
        isNull(books.deletedAt),
        isNotNull(interviewMessages.audioPath),
        isNull(interviewMessages.audioDeletedAt),
      ),
    );
  return rows.flatMap((row) =>
    row.audioPath
      ? [{ id: row.id, audioPath: row.audioPath, durationMs: row.durationMs ?? 0, transcribed: row.transcribed }]
      : [],
  );
}
