import { Logger } from '@nestjs/common';
import { accountsToRemind, adminActions, bookAccess, bookHandovers, books, expiredAccounts, profiles, type Db } from '@storvify/db';
import {
  accountCutoff,
  accountDeletionDate,
  accountReminderCutoff,
  deletePostHogPerson,
  type AccountClosedJob,
  type HandoverDeletedJob,
  type Locale,
} from '@storvify/shared';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { accountMailContent, type AccountMail, type AccountMailInput } from '../mail/account-mail-content';
import { sendMail } from '../mail/mail';
import { supabase, userEmail } from '../supabase/supabase';

// Lukkede konti (docs/DOMAIN.md, "Sletning af konto"). Loggen har kun id'er.
const logger = new Logger('AccountRetention');

/** Mail til brugeren, til dem, der skal overtage en bog, og til familien om de færdige bøger, de ikke længere kan læse. */
export async function mailClosedAccount(db: Db, { userId, sharedBookIds }: AccountClosedJob): Promise<void> {
  const [owner] = await db
    .select({ name: profiles.name, locale: profiles.locale, closedAt: profiles.closedAt })
    .from(profiles)
    .where(eq(profiles.id, userId));
  // Genåbnet, før jobbet nåede at køre.
  if (!owner?.closedAt) return;
  const deletedOn = accountDeletionDate(owner.closedAt);
  const handovers = await handoversFrom(db, userId);
  const death = await closedAfterDeath(db, userId, owner.closedAt);
  await mailTo(userId, 'closed', { locale: owner.locale, name: owner.name, deletedOn, death, given: handovers.map(({ title }) => title) });
  await mailOffers(handovers, owner.name, deletedOn, death);
  await mailFamily(db, 'family', sharedBookIds, owner.name, deletedOn);
}

/** Mail til den nye ejer, når fortælleren har fået os til at slette en overdraget bog. */
export async function mailDeletedHandover(db: Db, { bookId }: HandoverDeletedJob): Promise<void> {
  const [book] = await db
    .select({ title: books.title, ownerId: books.creatorId, deletedAt: books.deletedAt, locale: profiles.locale })
    .from(books)
    .innerJoin(profiles, eq(profiles.id, books.creatorId))
    .where(eq(books.id, bookId));
  if (!book?.deletedAt) return;
  // Bøger og konti slettes helt efter lige mange dage.
  const deletedOn = accountDeletionDate(book.deletedAt);
  await mailTo(book.ownerId, 'narrator', { locale: book.locale, titles: [book.title], deletedOn });
}

/** Påmindelsen, før kontoen slettes. Kunne mailen ikke sendes, prøves der igen næste dag. */
export async function remindClosedAccounts(db: Db): Promise<void> {
  for (const { id, name, locale, closedAt } of await accountsToRemind(db, accountCutoff(), accountReminderCutoff())) {
    const deletedOn = accountDeletionDate(closedAt);
    const handovers = await handoversFrom(db, id);
    const unclaimed = handovers.filter((handover) => !handover.acceptedAt);
    const death = await closedAfterDeath(db, id, closedAt);
    const sent = await mailTo(id, 'reminder', {
      locale,
      name,
      deletedOn,
      death,
      given: handovers.filter((handover) => handover.acceptedAt).map(({ title }) => title),
      unclaimed: unclaimed.map(({ title }) => title),
    });
    if (!sent) continue;
    await db.update(profiles).set({ closeReminderAt: new Date() }).where(eq(profiles.id, id));
    await mailOffers(handovers, name, deletedOn, death);
    await mailFamily(db, 'unclaimed', unclaimed.map(({ bookId }) => bookId), name, deletedOn, death);
  }
}

/** Lukket fra admin efter et dødsfald. Loggen har samme tidspunkt som lukningen, så en senere lukning ikke tæller med. */
async function closedAfterDeath(db: Db, userId: string, closedAt: Date): Promise<boolean> {
  const rows = await db
    .select({ id: adminActions.id })
    .from(adminActions)
    .where(
      and(
        eq(adminActions.customerId, userId),
        eq(adminActions.action, 'account_closed_death'),
        eq(adminActions.createdAt, closedAt),
      ),
    );
  return rows.length > 0;
}

type Handover = Awaited<ReturnType<typeof handoversFrom>>[number];

/** Bøgerne, brugeren vil give videre, og svaret fra den, der er spurgt. */
function handoversFrom(db: Db, userId: string) {
  return db
    .select({
      bookId: books.id,
      title: books.title,
      toUserId: bookHandovers.toUserId,
      locale: profiles.locale,
      acceptedAt: bookHandovers.acceptedAt,
      declinedAt: bookHandovers.declinedAt,
    })
    .from(bookHandovers)
    .innerJoin(books, and(eq(books.id, bookHandovers.bookId), eq(books.creatorId, userId)))
    .innerJoin(profiles, eq(profiles.id, bookHandovers.toUserId));
}

/** Spørger dem, der er valgt til at overtage en bog og ikke har svaret. */
async function mailOffers(
  handovers: Handover[],
  name: string | null,
  deletedOn: Date,
  death: boolean,
): Promise<void> {
  for (const { toUserId, locale, title, acceptedAt, declinedAt } of handovers) {
    if (acceptedAt || declinedAt) continue;
    await mailTo(toUserId, 'handover', { locale, name, titles: [title], deletedOn, death });
  }
}

/** Én mail pr. person, også når den gælder flere bøger. Den, der er spurgt om en bog, får ikke `unclaimed` om den. */
async function mailFamily(
  db: Db,
  mail: 'family' | 'unclaimed',
  bookIds: string[],
  name: string | null,
  deletedOn: Date,
  death = false,
): Promise<void> {
  if (bookIds.length === 0) return;
  const rows = await db
    .select({ userId: bookAccess.userId, locale: profiles.locale, title: books.title })
    .from(bookAccess)
    .innerJoin(books, eq(books.id, bookAccess.bookId))
    .innerJoin(profiles, eq(profiles.id, bookAccess.userId))
    .leftJoin(
      bookHandovers,
      and(eq(bookHandovers.bookId, bookAccess.bookId), eq(bookHandovers.toUserId, bookAccess.userId)),
    )
    .where(
      and(
        inArray(bookAccess.bookId, bookIds),
        eq(bookAccess.role, 'recipient'),
        isNull(profiles.closedAt),
        isNull(bookHandovers.bookId),
      ),
    );
  const family = new Map<string, { locale: Locale; titles: string[] }>();
  for (const { userId: id, locale, title } of rows) {
    const person = family.get(id) ?? { locale, titles: [] };
    person.titles.push(title);
    family.set(id, person);
  }
  for (const [id, person] of family) await mailTo(id, mail, { ...person, name, deletedOn, death });
}

/**
 * Sletter de konti helt, hvis frist er gået. Resten følger med via cascade, og
 * filerne tages af oprydningen af filer uden række. PostHog ryddes først, for
 * bagefter er id'et væk. Fejler én, fortsætter de andre, og den prøves igen
 * næste dag.
 */
export async function purgeClosedAccounts(db: Db): Promise<void> {
  for (const id of await expiredAccounts(db, accountCutoff())) {
    try {
      await deletePostHogPerson({ host: ENV.POSTHOG_HOST, key: ENV.POSTHOG_PERSONAL_API_KEY }, id);
    } catch (error) {
      logger.error(`Could not delete the closed account ${id} in PostHog: ${error}`);
      continue;
    }
    const { error } = await supabase.auth.admin.deleteUser(id);
    if (error) logger.error(`Could not delete the closed account ${id}: ${error.message}`);
    else logger.log(`Deleted the closed account ${id}`);
  }
}

async function mailTo(userId: string, mail: AccountMail, input: AccountMailInput): Promise<boolean> {
  const { email, reason } = await userEmail(userId);
  if (!email) {
    logger.error(`No email for ${userId}: ${reason}`);
    return false;
  }
  return sendMail({ to: email, from: 'noreply', ...accountMailContent(mail, input) });
}
