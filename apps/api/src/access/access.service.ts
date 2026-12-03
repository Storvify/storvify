import { BadGatewayException, GoneException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { bookAccess, bookInvites, books, giftCards, profiles, type Db } from '@storvify/db';
import { type BookAccess, type InviteByEmail, type InvitePreview } from '@storvify/shared';
import { randomBytes } from 'node:crypto';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { authUsersWithEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { BrevoService } from '../support/brevo.service';
import { inviteMail } from './access-mail';

const TOKEN_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

// 24 tegn giver over 120 bit, så et link kan ikke gættes.
function newToken(): string {
  return Array.from(randomBytes(24), (byte) => TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length]).join('');
}

/**
 * Hvem der kan læse og lytte til en bog (docs/DOMAIN.md, "Adgang til en bog").
 * Kun skaberen inviterer og fjerner adgang; den inviterede får en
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
    await this.books.getAsCreator(userId, bookId);
    const [people, [gift], invites] = await Promise.all([
      this.db
        .select({
          userId: bookAccess.userId,
          since: bookAccess.createdAt,
          name: profiles.name,
          email: authUsersWithEmail.email,
        })
        .from(bookAccess)
        .leftJoin(profiles, eq(profiles.id, bookAccess.userId))
        .leftJoin(authUsersWithEmail, eq(authUsersWithEmail.id, bookAccess.userId))
        .where(and(eq(bookAccess.bookId, bookId), eq(bookAccess.role, 'recipient')))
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
      })),
      invites: invites
        .filter((i) => i.email !== null)
        .map((i) => ({ id: i.id, email: i.email!, sentAt: i.createdAt.toISOString() })),
      link: link ? { id: link.id, token: link.token } : null,
    };
  }

  /** Sender en invitation på mail. Den kan bruges én gang. */
  async inviteByEmail(userId: string, bookId: string, input: InviteByEmail): Promise<BookAccess> {
    const book = await this.books.getAsCreator(userId, bookId);
    const token = newToken();
    const [invite] = await this.db
      .insert(bookInvites)
      .values({ bookId, invitedBy: userId, email: input.email, token })
      .returning({ id: bookInvites.id });
    const [[inviter], [member]] = await Promise.all([
      this.db.select({ name: profiles.name }).from(profiles).where(eq(profiles.id, userId)),
      // Kun mailens tekst afhænger af det. Skaberen får ikke at vide, om mailen har en konto.
      this.db
        .select({ id: authUsersWithEmail.id })
        .from(authUsersWithEmail)
        .where(eq(sql`lower(${authUsersWithEmail.email})`, input.email))
        .limit(1),
    ]);
    const sent = await this.brevo.send({
      to: input.email,
      ...inviteMail(book.locale, {
        from: inviter?.name ?? null,
        title: book.title,
        url: inviteUrl(token),
        member: member !== undefined,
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
    await this.books.getAsCreator(userId, bookId);
    await this.db
      .update(bookInvites)
      .set({ revokedAt: new Date() })
      .where(and(eq(bookInvites.id, inviteId), eq(bookInvites.bookId, bookId), isNull(bookInvites.revokedAt)));
    return this.overview(userId, bookId);
  }

  /** Fjerner en modtagers adgang, også køberens. Skaberen kan ikke fjernes. */
  async remove(userId: string, bookId: string, personId: string): Promise<BookAccess> {
    await this.books.getAsCreator(userId, bookId);
    await this.db
      .delete(bookAccess)
      .where(and(eq(bookAccess.bookId, bookId), eq(bookAccess.userId, personId), eq(bookAccess.role, 'recipient')));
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
