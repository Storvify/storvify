import { bookPayers, books, type Db, type Tx } from '@storvify/db';
import { PAYER_REQUEST_DAYS } from '@storvify/shared';
import { and, eq, exists, gt, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { authUsersWithEmail } from '../db/auth-users';

type Exec = Pick<Db | Tx, 'select' | 'update'>;

/** Ikke lukket og ikke for gammel. Den kan være afvist. */
export const currentRequest = and(
  isNull(bookPayers.closedAt),
  gt(bookPayers.createdAt, sql`now() - make_interval(days => ${PAYER_REQUEST_DAYS}::int)`),
);

/** Den voksne kan stadig bruge forespørgslen. */
export const openRequest = and(currentRequest, isNull(bookPayers.declinedAt));

/**
 * Forespørgsler til brugeren: åbnet med linket, eller sendt til brugerens
 * bekræftede mail, så de også står i mobilappen, uden at linket er åbnet.
 */
export function requestsTo(db: Exec, userId: string) {
  return and(
    openRequest,
    ne(books.creatorId, userId),
    isNull(books.deletedAt),
    or(
      eq(bookPayers.payerId, userId),
      and(
        isNull(bookPayers.payerId),
        exists(
          db
            .select({ id: authUsersWithEmail.id })
            .from(authUsersWithEmail)
            .where(
              and(
                eq(authUsersWithEmail.id, userId),
                isNotNull(authUsersWithEmail.emailConfirmedAt),
                eq(sql`lower(${authUsersWithEmail.email})`, bookPayers.email),
              ),
            ),
        ),
      ),
    ),
  );
}

/** Forespørgslen til brugeren om at betale bogen, eller null. */
export async function findPayerRequest(db: Exec, userId: string, bookId: string) {
  const [row] = await db
    .select({ id: bookPayers.id, pages: bookPayers.pages, email: bookPayers.email, creatorId: books.creatorId })
    .from(bookPayers)
    .innerJoin(books, eq(books.id, bookPayers.bookId))
    .where(and(eq(bookPayers.bookId, bookId), requestsTo(db, userId)));
  // Mailen slettes, når bogen er betalt.
  return row ? { ...row, usedUp: row.email === null } : null;
}

/** Den første konto, der åbner linket, får det. False, når en anden har det. */
export async function claimRequest(db: Exec, id: string, userId: string): Promise<boolean> {
  const [mine] = await db
    .update(bookPayers)
    .set({ payerId: userId })
    .where(and(eq(bookPayers.id, id), or(isNull(bookPayers.payerId), eq(bookPayers.payerId, userId))))
    .returning({ id: bookPayers.id });
  return mine !== undefined;
}

/** Bogen er betalt, af hvem det end var: mailen slettes, og linket er brugt. */
export async function useUpRequests(db: Exec, bookId: string): Promise<void> {
  await db.update(bookPayers).set({ email: null }).where(eq(bookPayers.bookId, bookId));
}
