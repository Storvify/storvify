import {
  BadGatewayException,
  BadRequestException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { bookAccess, bookHeirs, bookInvites, books, giftCards, profiles, type Db } from '@storvify/db';
import { type BookAccess, type ChooseHeir, HANDOVER_ENABLED, type InviteByEmail, type InvitePreview } from '@storvify/shared';
import { and, asc, count, desc, eq, gt, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { authUsersWithEmail, userIdByEmail } from '../db/auth-users';
import { randomToken } from '../common/random-token';
import { DB } from '../db/db.module';
import { BrevoService } from '../mail/brevo.service';
import { inviteMail } from './access-mail';

// Højst så mange invitationer pr. mail pr. bruger det seneste døgn. Mailen
// bærer bogens titel og brugerens navn, som brugeren selv skriver, så uden
// loft kunne api'en bruges til at sende spam fra vores domæne.
export const EMAIL_INVITES_PER_DAY = 20;

// 24 tegn giver over 120 bit, så et link kan ikke gættes.
function newToken(): string {
  return randomToken(24);
}

/**
 * Hvem der kan læse og lytte til en bog (docs/DOMAIN.md, "Adgang til en bog").
 * Kun ejeren (skaberen, eller den, bogen er givet videre til) inviterer og fjerner adgang; den inviterede får en
 * `recipient`-række i book_access.
 */
@Injectable()
export class AccessService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    private readonly brevo: BrevoService,
  ) {}

  async overview(userId: string, bookId: string): Promise<BookAccess> {
    await this.books.getAsOwner(userId, bookId);
    const [people, [gift], invites] = await Promise.all([
      this.db
        .select({
          userId: bookAccess.userId,
          since: bookAccess.createdAt,
          name: profiles.name,
          email: authUsersWithEmail.email,
          heir: isNotNull(bookHeirs.userId).mapWith(Boolean),
        })
        .from(bookAccess)
        .leftJoin(profiles, eq(profiles.id, bookAccess.userId))
        .leftJoin(authUsersWithEmail, eq(authUsersWithEmail.id, bookAccess.userId))
        .leftJoin(bookHeirs, and(eq(bookHeirs.bookId, bookAccess.bookId), eq(bookHeirs.userId, bookAccess.userId)))
        // Den, bogen er givet videre til, er selv modtager.
        .where(and(eq(bookAccess.bookId, bookId), eq(bookAccess.role, 'recipient'), ne(bookAccess.userId, userId)))
        .orderBy(asc(bookAccess.createdAt)),
      this.db.select({ buyer: giftCards.purchaserId }).from(giftCards).where(eq(giftCards.bookId, bookId)),
      this.db
        .select()
        .from(bookInvites)
        .where(and(eq(bookInvites.bookId, bookId), isNull(bookInvites.revokedAt), isNull(bookInvites.acceptedAt)))
        .orderBy(desc(bookInvites.createdAt)),
    ]);
    const link = invites.find((i) => i.email === null);
    return {
      people: people.map((p) => ({
        userId: p.userId,
        name: p.name,
        email: p.email,
        giftBuyer: p.userId === gift?.buyer,
        since: p.since.toISOString(),
        heir: p.heir,
      })),
      canChooseHeir: HANDOVER_ENABLED,
      invites: invites
        .filter((i) => i.email !== null)
        .map((i) => ({ id: i.id, email: i.email!, sentAt: i.createdAt.toISOString() })),
      link: link ? { id: link.id, token: link.token } : null,
    };
  }

  /** Sender en invitation på mail. Den kan bruges én gang. */
  async inviteByEmail(userId: string, bookId: string, input: InviteByEmail): Promise<BookAccess> {
    const book = await this.books.getAsOwner(userId, bookId);
    const [recent] = await this.db
      .select({ count: count() })
      .from(bookInvites)
      .where(
        and(
          eq(bookInvites.invitedBy, userId),
          isNotNull(bookInvites.email),
          gt(bookInvites.createdAt, sql`now() - interval '1 day'`),
        ),
      );
    if ((recent?.count ?? 0) >= EMAIL_INVITES_PER_DAY) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    const token = newToken();
    const [invite] = await this.db
      .insert(bookInvites)
      .values({ bookId, invitedBy: userId, email: input.email, token })
      .returning({ id: bookInvites.id });
    const [[inviter], member] = await Promise.all([
      this.db.select({ name: profiles.name }).from(profiles).where(eq(profiles.id, userId)),
      // Kun mailens tekst afhænger af det. Skaberen får ikke at vide, om mailen har en konto.
      userIdByEmail(this.db, input.email),
    ]);
    const sent = await this.brevo.send({
      to: input.email,
      ...inviteMail(book.locale, {
        from: inviter?.name ?? null,
        title: book.title,
        url: inviteUrl(token),
        member: member !== null,
      }),
      from: 'noreply',
    });
    // En invitation, der aldrig kom frem, skal ikke stå og vente i oversigten.
    if (!sent) {
      await this.db.delete(bookInvites).where(eq(bookInvites.id, invite!.id));
      throw new BadGatewayException('The invitation could not be sent');
    }
    return this.overview(userId, bookId);
  }

  /** Bogens delelink. Der er højst ét åbent ad gangen. */
  async createLink(userId: string, bookId: string): Promise<BookAccess> {
    const current = await this.overview(userId, bookId);
    if (current.link) return current;
    await this.db.insert(bookInvites).values({ bookId, invitedBy: userId, token: newToken() });
    return this.overview(userId, bookId);
  }

  /** Lukker et delelink eller trækker en mail tilbage. Adgang, der er givet, bliver. */
  async revoke(userId: string, bookId: string, inviteId: string): Promise<BookAccess> {
    await this.books.getAsOwner(userId, bookId);
    await this.db
      .update(bookInvites)
      .set({ revokedAt: new Date() })
      .where(and(eq(bookInvites.id, inviteId), eq(bookInvites.bookId, bookId), isNull(bookInvites.revokedAt)));
    return this.overview(userId, bookId);
  }

  /** Fjerner en modtagers adgang, også køberens. Ejeren kan ikke fjernes. */
  async remove(userId: string, bookId: string, personId: string): Promise<BookAccess> {
    await this.books.getAsOwner(userId, bookId);
    await this.db
      .delete(bookAccess)
      .where(
        and(
          eq(bookAccess.bookId, bookId),
          eq(bookAccess.userId, personId),
          eq(bookAccess.role, 'recipient'),
          ne(bookAccess.userId, userId),
        ),
      );
    return this.overview(userId, bookId);
  }

  /** Vælger, hvem der skal passe på bogen efter ejeren, eller ingen. Kun en, der har adgang. */
  async setHeir(userId: string, bookId: string, choice: ChooseHeir): Promise<BookAccess> {
    if (!HANDOVER_ENABLED) throw new NotFoundException();
    const { people } = await this.overview(userId, bookId);
    if (choice.userId === null) {
      await this.db.delete(bookHeirs).where(eq(bookHeirs.bookId, bookId));
      return this.overview(userId, bookId);
    }
    if (!people.some((person) => person.userId === choice.userId)) {
      throw new BadRequestException('This person cannot read the book');
    }
    const heir = { userId: choice.userId, consentVersion: choice.consentVersion, createdAt: new Date() };
    await this.db
      .insert(bookHeirs)
      .values({ bookId, ...heir })
      .onConflictDoUpdate({ target: bookHeirs.bookId, set: heir });
    return this.overview(userId, bookId);
  }

  async preview(userId: string, token: string): Promise<InvitePreview> {
    const invite = await this.find(token);
    const [access] = await this.db
      .select({ role: bookAccess.role })
      .from(bookAccess)
      .where(and(eq(bookAccess.bookId, invite.bookId), eq(bookAccess.userId, userId)));
    // Skaberens visning af bogen siger, om den er færdig.
    const book = await this.books.get(invite.invitedBy, invite.bookId);
    return {
      bookId: invite.bookId,
      title: invite.title,
      coverColor: book.coverColor,
      fromName: invite.fromName,
      ready: book.progress.stage === 'ready',
      state: access?.role === 'creator' ? 'own' : access ? 'yours' : invite.revokedAt ? 'closed' : usedByOther(invite, userId) ? 'used' : 'open',
    };
  }

  /** Giver brugeren adgang. Idempotent for den, der allerede har adgang. */
  async accept(userId: string, token: string): Promise<{ bookId: string }> {
    return this.db.transaction(async (tx) => {
      const invite = await this.find(token, tx);
      const [access] = await tx
        .select({ id: bookAccess.id })
        .from(bookAccess)
        .where(and(eq(bookAccess.bookId, invite.bookId), eq(bookAccess.userId, userId)));
      if (access) return { bookId: invite.bookId };
      if (invite.revokedAt || usedByOther(invite, userId)) throw new GoneException('The invitation is no longer valid');
      await tx
        .insert(bookAccess)
        .values({ bookId: invite.bookId, userId, role: 'recipient' })
        .onConflictDoNothing();
      // En mail kan bruges én gang. Et delelink bliver ved, til det lukkes.
      if (invite.email !== null) {
        await tx
          .update(bookInvites)
          .set({ acceptedBy: userId, acceptedAt: new Date() })
          .where(and(eq(bookInvites.id, invite.id), isNull(bookInvites.acceptedAt)));
      }
      return { bookId: invite.bookId };
    });
  }

  private async find(token: string, db: Pick<Db, 'select'> = this.db) {
    const [row] = await db
      .select({ invite: bookInvites, title: books.title, fromName: profiles.name })
      .from(bookInvites)
      .innerJoin(books, and(eq(books.id, bookInvites.bookId), isNull(books.deletedAt)))
      .leftJoin(profiles, eq(profiles.id, bookInvites.invitedBy))
      .where(eq(bookInvites.token, token))
      .for('update', { of: bookInvites });
    if (!row) throw new NotFoundException('Unknown invitation');
    return { ...row.invite, title: row.title, fromName: row.fromName };
  }
}

function inviteUrl(token: string): string {
  return `${ENV.APP_URL}/invite/${token}`;
}

function usedByOther(invite: { email: string | null; acceptedBy: string | null; acceptedAt: Date | null }, userId: string) {
  return invite.email !== null && invite.acceptedAt !== null && invite.acceptedBy !== userId;
}
