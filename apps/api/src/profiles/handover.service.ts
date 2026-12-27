import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { bookAccess, bookHandovers, bookHeirs, books, profiles, type Db, type NewHandover } from '@storvify/db';
import {
  accountCutoff,
  accountDeletionDate,
  HANDOVER_CONSENT_VERSION,
  HANDOVER_ENABLED,
  type AdminDeathPreview,
  type HandoverOffer,
  type HandoverOption,
} from '@storvify/shared';
import { and, asc, eq, gte, inArray, isNotNull, isNull, ne } from 'drizzle-orm';
import { BooksService } from '../books/books.service';
import { authUsersWithEmail } from '../db/auth-users';
import { DB } from '../db/db.module';

const unanswered = and(isNull(bookHandovers.acceptedAt), isNull(bookHandovers.declinedAt));

/** En bog givet videre, når kontoen slettes (docs/DOMAIN.md, "Giv bogen videre"). */
@Injectable()
export class HandoverService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
  ) {}

  /** Brugerens færdige bøger, som mindst én anden med en åben konto kan læse. */
  async options(userId: string): Promise<HandoverOption[]> {
    if (!HANDOVER_ENABLED) return [];
    const ids = await this.books.readyBookIds(userId);
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({
        bookId: books.id,
        title: books.title,
        userId: bookAccess.userId,
        name: profiles.name,
        email: authUsersWithEmail.email,
        heir: isNotNull(bookHeirs.userId).mapWith(Boolean),
      })
      .from(bookAccess)
      .innerJoin(books, eq(books.id, bookAccess.bookId))
      .innerJoin(profiles, and(eq(profiles.id, bookAccess.userId), isNull(profiles.closedAt)))
      .leftJoin(authUsersWithEmail, eq(authUsersWithEmail.id, bookAccess.userId))
      .leftJoin(bookHeirs, and(eq(bookHeirs.bookId, bookAccess.bookId), eq(bookHeirs.userId, bookAccess.userId)))
      .where(and(inArray(bookAccess.bookId, ids), ne(bookAccess.userId, userId)))
      .orderBy(asc(books.createdAt), asc(bookAccess.createdAt));
    const options = new Map<string, HandoverOption>();
    for (const { bookId, title, ...person } of rows) {
      const option = options.get(bookId) ?? { bookId, title, people: [] };
      option.people.push(person);
      options.set(bookId, option);
    }
    return [...options.values()];
  }

  /** Valgene, som databasen skal have dem. 400, hvis en bog eller person ikke kan vælges. */
  async check(userId: string, chosen: { bookId: string; toUserId: string }[]): Promise<NewHandover[]> {
    if (chosen.length === 0) return [];
    const options = await this.options(userId);
    const valid = chosen.every(({ bookId, toUserId }) =>
      options.find((option) => option.bookId === bookId)?.people.some((person) => person.userId === toUserId),
    );
    if (!valid || new Set(chosen.map(({ bookId }) => bookId)).size !== chosen.length) {
      throw new BadRequestException('A book cannot be handed over to this person');
    }
    return chosen.map((choice) => ({ ...choice, consentVersion: HANDOVER_CONSENT_VERSION }));
  }

  /** Bøgerne ved et dødsfald, og den, ejeren valgte i "Del bog". En lukket konto kan ikke overtage. */
  async forDeath(userId: string): Promise<{ preview: AdminDeathPreview; given: NewHandover[] }> {
    const readyIds = new Set(await this.books.readyBookIds(userId));
    const rows = await this.db
      .select({
        bookId: books.id,
        title: books.title,
        heirId: profiles.id,
        name: profiles.name,
        email: authUsersWithEmail.email,
        consentVersion: bookHeirs.consentVersion,
      })
      .from(books)
      .leftJoin(bookHeirs, eq(bookHeirs.bookId, books.id))
      .leftJoin(profiles, and(eq(profiles.id, bookHeirs.userId), isNull(profiles.closedAt)))
      .leftJoin(authUsersWithEmail, eq(authUsersWithEmail.id, profiles.id))
      .where(and(eq(books.creatorId, userId), isNull(books.deletedAt)))
      .orderBy(asc(books.createdAt));
    const ready = rows.filter(({ bookId }) => readyIds.has(bookId));
    return {
      preview: {
        ready: ready.map(({ bookId, title, heirId, name, email }) => ({
          bookId,
          title,
          heir: heirId ? { id: heirId, name, email } : null,
        })),
        unfinished: rows.filter(({ bookId }) => !readyIds.has(bookId)).map(({ title }) => title),
      },
      // Samtykket er det fra "Del bog", ikke det fra "Slet konto".
      given: ready.flatMap(({ bookId, heirId, consentVersion }) =>
        heirId ? [{ bookId, toUserId: heirId, consentVersion: `heir-${consentVersion}` }] : [],
      ),
    };
  }

  /** Tilbud til brugeren, der venter på et svar. */
  async offers(userId: string): Promise<HandoverOffer[]> {
    const rows = await this.db
      .select({
        bookId: books.id,
        title: books.title,
        coverColor: books.coverColor,
        fromName: profiles.name,
        closedAt: profiles.closedAt,
      })
      .from(bookHandovers)
      .innerJoin(books, eq(books.id, bookHandovers.bookId))
      .innerJoin(profiles, and(eq(profiles.id, books.creatorId), gte(profiles.closedAt, accountCutoff())))
      .where(and(eq(bookHandovers.toUserId, userId), unanswered));
    return rows.map(({ closedAt, ...offer }) => ({
      ...offer,
      answerBefore: accountDeletionDate(closedAt!).toISOString(),
    }));
  }

  async answer(userId: string, bookId: string, accept: boolean): Promise<void> {
    const now = new Date();
    // Når fristen er gået, kan bogen være ved at blive slettet.
    const open = this.db
      .select({ id: books.id })
      .from(books)
      .innerJoin(profiles, and(eq(profiles.id, books.creatorId), gte(profiles.closedAt, accountCutoff())));
    const [answered] = await this.db
      .update(bookHandovers)
      .set(accept ? { acceptedAt: now } : { declinedAt: now })
      .where(
        and(
          eq(bookHandovers.bookId, bookId),
          inArray(bookHandovers.bookId, open),
          eq(bookHandovers.toUserId, userId),
          unanswered,
        ),
      )
      .returning({ bookId: bookHandovers.bookId });
    if (!answered) throw new NotFoundException('No offer to answer');
  }
}
