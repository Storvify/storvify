import { z } from 'zod';
import { DELETED_BOOK_PURGE_DAYS } from './book';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Så længe kan en lukket konto åbnes igen. Bøgerne slettes efter samme frist. */
export const ACCOUNT_REOPEN_DAYS = DELETED_BOOK_PURGE_DAYS;

/** Påmindelsen sendes så mange dage, før kontoen slettes. */
export const ACCOUNT_REMINDER_DAYS = 7;

/** Dagen, hvor en konto lukket på `closedAt` slettes. */
export const accountDeletionDate = (closedAt: string | Date): Date =>
  new Date(new Date(closedAt).getTime() + ACCOUNT_REOPEN_DAYS * DAY_MS);

/** Konti lukket før det her tidspunkt skal slettes og kan ikke åbnes igen. */
export const accountCutoff = (now = new Date()): Date => new Date(now.getTime() - ACCOUNT_REOPEN_DAYS * DAY_MS);

/** Konti lukket før det her tidspunkt skal have påmindelsen. */
export const accountReminderCutoff = (now = new Date()): Date =>
  new Date(now.getTime() - (ACCOUNT_REOPEN_DAYS - ACCOUNT_REMINDER_DAYS) * DAY_MS);

/**
 * Lukning af kontoen. `appleCode` kommer fra iPhone-appen, så api'en kan trække
 * "Log ind med Apple" tilbage. `handovers` er de færdige bøger, der gives videre;
 * ældre apps sender dem ikke, og så slettes bøgerne.
 */
export const CloseAccountSchema = z
  .object({
    appleCode: z.string().min(1).optional(),
    handovers: z.array(z.object({ bookId: z.uuid(), toUserId: z.uuid() })).default([]),
  })
  .default({ handovers: [] });
export type CloseAccount = z.input<typeof CloseAccountSchema>;

/** retention-køen: mails, når en konto er lukket. Kun id'er. */
export const AccountClosedJobSchema = z.object({
  userId: z.uuid(),
  // Færdige bøger, som familien kunne se.
  sharedBookIds: z.array(z.uuid()),
});
export type AccountClosedJob = z.infer<typeof AccountClosedJobSchema>;

export const HandoverDeletedJobSchema = z.object({ bookId: z.uuid() });
export type HandoverDeletedJob = z.infer<typeof HandoverDeletedJobSchema>;
