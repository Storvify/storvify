import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { bookPayers, books, profiles, type Db } from '@storvify/db';
import { isAdult, type AskPayer, type PayableBook, type PayableBooks, type PayerRequest } from '@storvify/shared';
import { and, count, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';
import type Stripe from 'stripe';
import { ENV } from 'varlock/env';
import { BooksService } from '../books/books.service';
import { randomToken } from '../common/random-token';
import { emailOf, userIdByEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { BrevoService } from '../mail/brevo.service';
import { paymentPending } from '../sample/payment-pending';
import { SampleService } from '../sample/sample.service';
import { STRIPE } from '../stripe/stripe.module';
import { payerMail } from './payer-mail';
import { claimRequest, currentRequest, findPayerRequest, openRequest, requestsTo } from './payer-requests';

// Mailen bærer titlen og navnet, som brugeren selv skriver, og går til
// fremmede, så uden loft kunne den bruges til spam.
export const PAYER_REQUESTS_PER_DAY = 5;

/**
 * En voksen betaler for en andens bog (docs/DOMAIN.md, "En voksen betaler").
 * Den voksne ser titel, omslag, pris og hvem der spørger, aldrig indholdet.
 * Selve betalingen er SampleService, som når skaberen selv betaler.
 */
@Injectable()
export class PayersService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    private readonly sample: SampleService,
    private readonly brevo: BrevoService,
    @Inject(STRIPE) private readonly stripe: Stripe,
  ) {}

  /** Skaberens egen forespørgsel. En brugt, lukket eller for gammel tæller ikke. */
  async current(userId: string, bookId: string): Promise<PayerRequest> {
    await this.books.getAsCreator(userId, bookId);
    const [row] = await this.db
      .select()
      .from(bookPayers)
      .where(and(eq(bookPayers.bookId, bookId), currentRequest, isNotNull(bookPayers.email)));
    return {
      request: row
        ? { email: row.email!, pages: row.pages, sentAt: row.createdAt.toISOString(), declined: row.declinedAt !== null }
        : null,
    };
  }

  /** Sender linket til den voksne. En tidligere forespørgsel lukkes. */
  async ask(userId: string, bookId: string, input: AskPayer): Promise<PayerRequest> {
    const { book } = await this.sample.choosePages(userId, bookId, input.pages);
    if ((await emailOf(this.db, userId))?.toLowerCase() === input.email) {
      throw new BadRequestException('You cannot ask yourself');
    }
    const [recent] = await this.db
      .select({ count: count() })
      .from(bookPayers)
      .where(and(eq(bookPayers.invitedBy, userId), gt(bookPayers.createdAt, sql`now() - interval '1 day'`)));
    if ((recent?.count ?? 0) >= PAYER_REQUESTS_PER_DAY) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    const token = randomToken(24);
    const id = await this.db.transaction(async (tx) => {
      await tx
        .update(bookPayers)
        .set({ closedAt: new Date(), email: null })
        .where(and(eq(bookPayers.bookId, bookId), isNull(bookPayers.closedAt)));
      const [row] = await tx
        .insert(bookPayers)
        .values({ bookId, invitedBy: userId, email: input.email, token, pages: input.pages })
        .returning({ id: bookPayers.id });
      return row!.id;
    });
    const [[from], member] = await Promise.all([
      this.db.select({ name: profiles.name }).from(profiles).where(eq(profiles.id, userId)),
      // Kun mailens tekst afhænger af det. Skaberen får ikke at vide, om mailen har en konto.
      userIdByEmail(this.db, input.email),
    ]);
    const sent = await this.brevo.send({
      to: input.email,
      ...payerMail(book.locale, {
        from: from?.name ?? null,
        title: book.title,
        url: `${ENV.APP_URL}/pay/${token}`,
        member: member !== null,
      }),
      from: 'noreply',
    });
    if (!sent) {
      await this.db.delete(bookPayers).where(eq(bookPayers.id, id));
      throw new BadGatewayException('The request could not be sent');
    }
    return this.current(userId, bookId);
  }

  async withdraw(userId: string, bookId: string): Promise<PayerRequest> {
    await this.books.getAsCreator(userId, bookId);
    await this.db
      .update(bookPayers)
      .set({ closedAt: new Date(), email: null })
      .where(and(eq(bookPayers.bookId, bookId), isNull(bookPayers.closedAt), isNotNull(bookPayers.email)));
    return { request: null };
  }

  /** Den voksne åbner linket fra mailen med sin konto. */
  async open(userId: string, token: string): Promise<{ id: string }> {
    const [row] = await this.db
      .select({ id: bookPayers.id, bookId: bookPayers.bookId, creatorId: books.creatorId })
      .from(bookPayers)
      .innerJoin(books, and(eq(books.id, bookPayers.bookId), isNull(books.deletedAt)))
      .where(and(eq(bookPayers.token, token), openRequest));
    if (!row) throw new NotFoundException('Unknown request');
    if (row.creatorId === userId) throw new ConflictException('This is your own book');
    await this.assertAdult(userId);
    if (!(await claimRequest(this.db, row.id, userId))) throw new GoneException('The link is used by someone else');
    return { id: row.bookId };
  }

  /** Bøger, der venter på, at brugeren betaler. */
  async list(userId: string): Promise<PayableBooks> {
    const rows = await this.db
      .select({ id: books.id, title: books.title, coverColor: books.coverColor, fromName: profiles.name })
      .from(bookPayers)
      .innerJoin(books, eq(books.id, bookPayers.bookId))
      .innerJoin(profiles, eq(profiles.id, books.creatorId))
      .where(and(requestsTo(this.db, userId), isNull(books.paidAt), isNotNull(bookPayers.email)))
      .orderBy(desc(bookPayers.createdAt));
    return { books: rows };
  }

  async get(userId: string, bookId: string): Promise<PayableBook> {
    const request = await this.find(userId, bookId);
    await this.assertAdult(userId);
    const [row] = await this.db
      .select({
        title: books.title,
        coverColor: books.coverColor,
        locale: books.language,
        paidAt: books.paidAt,
        fromName: profiles.name,
      })
      .from(books)
      .innerJoin(profiles, eq(profiles.id, books.creatorId))
      .where(eq(books.id, bookId));
    const { paidAt, ...book } = row!;
    return {
      ...book,
      id: bookId,
      pages: request.pages,
      basePrice: await this.sample.basePrice(),
      paid: paidAt !== null,
      paymentPending: paidAt === null && (await paymentPending(this.db, this.stripe, bookId)),
    };
  }

  /** Nej tak. Skaberen kan se det og spørge en anden. */
  async decline(userId: string, bookId: string): Promise<void> {
    const request = await this.find(userId, bookId);
    if (request.usedUp) throw new ConflictException('The book is already paid');
    await this.db.update(bookPayers).set({ declinedAt: new Date() }).where(eq(bookPayers.id, request.id));
  }

  private async find(userId: string, bookId: string) {
    const request = await findPayerRequest(this.db, userId, bookId);
    if (!request) throw new NotFoundException('Unknown request');
    return request;
  }

  private async assertAdult(userId: string): Promise<void> {
    const [profile] = await this.db
      .select({ birthDate: profiles.birthDate })
      .from(profiles)
      .where(eq(profiles.id, userId));
    if (!isAdult(profile?.birthDate ?? null)) throw new ForbiddenException('Only an adult can pay for others');
  }
}
