import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { giftCards, profiles, type Db } from '@storvify/db';
import {
  GIFT_CODE_ALPHABET,
  GIFT_CODE_LENGTH,
  GIFT_MAX_DAYS_AHEAD,
  giftToday,
  type Checkout,
  type CreateGift,
  type GiftPreview,
  type Gifts,
} from '@storvify/shared';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import Stripe from 'stripe';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { SampleService } from '../sample/sample.service';

// Rate-limit på opslag af koder (docs/DOMAIN.md, "Gavekort"): højst så mange
// forkerte koder pr. bruger i vinduet. I hukommelsen, fordi api'en kører som
// én proces.
const MAX_MISSES = 10;
const MISS_WINDOW_MS = 60 * 60 * 1000;

function newCode(): string {
  return Array.from({ length: GIFT_CODE_LENGTH }, () => GIFT_CODE_ALPHABET[randomInt(GIFT_CODE_ALPHABET.length)]).join('');
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Gavebeviser (docs/DOMAIN.md, "Gavekort"): køberen betaler med Stripe
 * Checkout, workeren mailer koden til modtageren på den valgte dato, og
 * modtageren indløser den. Modtagerens næste nye bog er så betalt
 * (BooksService.create). Kun webhooken markerer et gavebevis betalt.
 */
@Injectable()
export class GiftsService {
  private readonly stripe = new Stripe(ENV.STRIPE_SECRET_KEY);
  private readonly misses = new Map<string, { count: number; since: number }>();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly sample: SampleService,
  ) {}

  // Kun betalte gavebeviser. En afbrudt betaling efterlader en række, som
  // køberen ikke skal se.
  async list(userId: string): Promise<Gifts> {
    const rows = await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.purchaserId, userId), isNotNull(giftCards.paidAt)))
      .orderBy(desc(giftCards.createdAt));
    return {
      gifts: rows.map((row) => ({
        id: row.id,
        code: row.code,
        recipientName: row.recipientName,
        recipientEmail: row.recipientEmail,
        fromName: row.fromName,
        message: row.message,
        deliverOn: row.deliverOn,
        status: row.redeemedAt ? 'redeemed' : row.sentAt ? 'sent' : 'scheduled',
        locale: row.locale,
      })),
      price: await this.sample.bookPrice(),
    };
  }

  async checkout(userId: string, input: CreateGift, appUrl: string): Promise<Checkout> {
    const today = giftToday();
    if (input.deliverOn < today || input.deliverOn > addDays(today, GIFT_MAX_DAYS_AHEAD)) {
      throw new BadRequestException('The delivery date is out of range');
    }
    const [profile] = await this.db
      .select({ locale: profiles.locale })
      .from(profiles)
      .where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();

    const code = newCode();
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: ENV.STRIPE_PRICE_ID, quantity: 1 }],
      success_url: `${appUrl}/gifts?paid=1`,
      cancel_url: `${appUrl}/gifts`,
      locale: profile.locale,
      metadata: { kind: 'gift', userId },
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    await this.db.insert(giftCards).values({
      code,
      purchaserId: userId,
      stripeSessionId: session.id,
      recipientName: input.recipientName,
      recipientEmail: input.recipientEmail,
      fromName: input.fromName,
      message: input.message || null,
      locale: profile.locale,
      deliverOn: input.deliverOn,
    });
    return { url: session.url };
  }

  async preview(userId: string, code: string): Promise<GiftPreview> {
    return this.toPreview(userId, await this.find(userId, code));
  }

  // Idempotent for den, der allerede har indløst den.
  async redeem(userId: string, code: string): Promise<GiftPreview> {
    const gift = await this.find(userId, code);
    // Kun en ikke-indløst kode opdateres, så to samtidige indløsninger ikke
    // begge vinder.
    const [redeemed] = gift.redeemedBy
      ? [gift]
      : await this.db
          .update(giftCards)
          .set({ redeemedBy: userId, redeemedAt: new Date() })
          .where(and(eq(giftCards.id, gift.id), isNull(giftCards.redeemedBy)))
          .returning();
    if (!redeemed || redeemed.redeemedBy !== userId) {
      throw new ConflictException('The gift is already redeemed');
    }
    return this.toPreview(userId, redeemed);
  }

  // En ukendt eller ubetalt kode tæller som en forkert kode.
  private async find(userId: string, code: string) {
    const now = Date.now();
    const miss = this.misses.get(userId);
    if (miss && now - miss.since > MISS_WINDOW_MS) this.misses.delete(userId);
    if ((this.misses.get(userId)?.count ?? 0) >= MAX_MISSES) {
      throw new HttpException('Too many attempts', HttpStatus.TOO_MANY_REQUESTS);
    }
    const [gift] = await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.code, code), isNotNull(giftCards.paidAt)));
    if (!gift) {
      const current = this.misses.get(userId) ?? { count: 0, since: now };
      this.misses.set(userId, { ...current, count: current.count + 1 });
      throw new NotFoundException('Unknown gift code');
    }
    return gift;
  }

  private toPreview(
    userId: string,
    gift: { fromName: string; recipientName: string; message: string | null; redeemedBy: string | null },
  ): GiftPreview {
    return {
      fromName: gift.fromName,
      recipientName: gift.recipientName,
      message: gift.message,
      redeemed: !gift.redeemedBy ? 'no' : gift.redeemedBy === userId ? 'byYou' : 'byOther',
    };
  }
}
