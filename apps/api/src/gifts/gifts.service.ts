import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { giftCards, profiles, type Db } from '@storvify/db';
import {
  canEditGreeting,
  GIFT_CODE_ALPHABET,
  GIFT_CODE_LENGTH,
  extraPagesPrice,
  giftExpiresOn,
  giftToday,
  isGiftDeliverOnValid,
  JOB_NAMES,
  QUEUES,
  type Checkout,
  type CreateGift,
  type Gift,
  type GiftGreeting,
  type GiftPreview,
  type Gifts,
  type GiftStatus,
  type PublicGift,
  type UpdateGiftDelivery,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { randomInt, randomUUID } from 'node:crypto';
import type Stripe from 'stripe';
import { giftCreditLeft, grantGiftCredit } from '../credits/credits';
import { ENV } from 'varlock/env';
import { userIdByEmail } from '../db/auth-users';
import { DB } from '../db/db.module';
import { SampleService } from '../sample/sample.service';
import { extraPagesLine } from '../stripe/checkout-lines';
import { STRIPE } from '../stripe/stripe.module';
import { sendDueGiftsNow } from './send-now';

// Rate-limit på opslag af koder (docs/DOMAIN.md, "Gavekort"): højst så mange
// forkerte koder pr. bruger (eller pr. IP uden login) i vinduet. I
// hukommelsen, fordi api'en kører som én proces.
const MAX_MISSES = 10;
const MISS_WINDOW_MS = 60 * 60 * 1000;

export function newCode(): string {
  return Array.from({ length: GIFT_CODE_LENGTH }, () => GIFT_CODE_ALPHABET[randomInt(GIFT_CODE_ALPHABET.length)]).join('');
}

// Leveringsdagen er tidligst i dag og højst et år frem (dansk dato).
export function assertDeliverOn(deliverOn: string): void {
  if (!isGiftDeliverOnValid(deliverOn)) {
    throw new BadRequestException('The delivery date is out of range');
  }
}

export type PaidGift = typeof giftCards.$inferSelect & { paidAt: Date };

// Sidste dag er med; dagen efter er gaven udløbet.
function isExpired(gift: PaidGift): boolean {
  return giftExpiresOn(gift.paidAt, gift.issueReason) < giftToday();
}

export function giftStatus(gift: PaidGift): GiftStatus {
  if (gift.redeemedAt) return 'redeemed';
  // Kun en gave, der ikke er indløst, kan annulleres.
  if (gift.cancelledAt) return 'cancelled';
  if (isExpired(gift)) return 'expired';
  // En print-gave er klar, så snart den er betalt.
  return gift.delivery === 'print' || gift.sentAt ? 'sent' : 'scheduled';
}

/** Et betalt gavebevis, som køberen ser det under Gaver og Ordrer og gaver. */
export function toGift(row: PaidGift): Gift {
  return {
    id: row.id,
    code: row.code,
    recipientName: row.recipientName,
    recipientEmail: row.recipientEmail,
    fromName: row.fromName,
    message: row.message,
    delivery: row.delivery,
    copyToBuyer: row.copyToBuyer,
    extraPages: row.extraPages,
    deliverOn: row.deliverOn,
    deliverTime: row.deliverTime.slice(0, 5),
    status: giftStatus(row),
    locale: row.locale,
    expiresOn: giftExpiresOn(row.paidAt, row.issueReason),
    paidAt: row.paidAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
    openedAt: row.openedAt?.toISOString() ?? null,
    redeemedAt: row.redeemedAt?.toISOString() ?? null,
  };
}

/**
 * Gavebeviser (docs/DOMAIN.md, "Gavekort"): køberen betaler med Stripe
 * Checkout, workeren mailer koden til modtageren på den valgte dato (eller
 * køberen printer den selv), og modtageren indløser den inden for tre år.
 * Indløsningen giver modtageren kredit (docs/DOMAIN.md, "Kredit"). Kun webhooken
 * markerer et gavebevis betalt.
 */
@Injectable()
export class GiftsService {
  private readonly logger = new Logger(GiftsService.name);
  private readonly misses = new Map<string, { count: number; since: number }>();

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly sample: SampleService,
    @InjectQueue(QUEUES.gifts) private readonly queue: Queue,
    @Inject(STRIPE) private readonly stripe: Stripe,
  ) {}

  // Kun betalte gavebeviser. En afbrudt betaling efterlader en række, som
  // køberen ikke skal se.
  // Med de gavekort, brugeren har fået og indløst, og hvad der er tilbage af
  // deres kredit.
  async list(userId: string): Promise<Gifts> {
    const rows = (await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.purchaserId, userId), isNotNull(giftCards.paidAt)))
      .orderBy(desc(giftCards.createdAt))) as PaidGift[];
    const received = (await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.redeemedBy, userId), isNotNull(giftCards.paidAt), isNotNull(giftCards.redeemedAt)))
      .orderBy(desc(giftCards.redeemedAt))) as (PaidGift & { redeemedAt: Date })[];
    const left = await giftCreditLeft(
      this.db,
      received.map((gift) => gift.id),
    );
    return {
      gifts: rows.map(toGift),
      received: received.map((gift) => {
        const credit = left.get(gift.id);
        return {
          code: gift.code,
          recipientName: gift.recipientName,
          fromName: gift.fromName,
          message: gift.message,
          redeemedAt: gift.redeemedAt.toISOString(),
          expiresOn: giftExpiresOn(gift.paidAt, gift.issueReason),
          left: credit && credit.amount > 0 ? credit : null,
        };
      }),
      price: await this.sample.basePrice(),
    };
  }

// Id'et laves her, så Stripe kan sende køberen tilbage til kvitteringen.
  async checkout(userId: string, input: CreateGift, buyerEmail: string | undefined, appUrl: string): Promise<Checkout> {
    assertDeliverOn(input.deliverOn);
    const [profile] = await this.db
      .select({ locale: profiles.locale })
      .from(profiles)
      .where(eq(profiles.id, userId));
    if (!profile) throw new NotFoundException();

    const id = randomUUID();
    const code = newCode();
    // Ekstra sider er en linje mere med beløbet fra koden (extraPagesLine).
    const extra = extraPagesPrice(input.extraPages);
    const base = extra > 0 ? await this.sample.basePrice() : null;
    if (extra > 0 && !base) throw new Error('Could not fetch the book price');
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        { price: ENV.STRIPE_PRICE_ID, quantity: 1 },
        ...(base ? extraPagesLine(profile.locale, input.extraPages, base.currency) : []),
      ],
success_url: `${appUrl}/gifts/${id}?paid=1`,
      cancel_url: `${appUrl}/gifts/new?step=4`,
      customer_email: buyerEmail,
      locale: profile.locale,
      metadata: { kind: 'gift', userId },
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    const byEmail = input.delivery === 'email';
    await this.db.insert(giftCards).values({
      id,
      code,
      purchaserId: userId,
      stripeSessionId: session.id,
      recipientName: input.recipientName,
      // En print-gave sendes aldrig, så den har ingen modtagermail.
      recipientEmail: byEmail ? input.recipientEmail : null,
      delivery: input.delivery,
      copyToBuyer: byEmail && input.copyToBuyer,
      fromName: input.fromName,
      message: input.message || null,
      locale: profile.locale,
      deliverOn: input.deliverOn,
      deliverTime: input.deliverTime,
      extraPages: input.extraPages,
    });
    return { url: session.url, clientSecret: null };
  }

  // Køberen flytter en planlagt gave på mail. Kun en gave, der hverken er
  // sendt eller indløst, opdateres, så en ændring ikke vinder over workeren.
  async updateDelivery(userId: string, id: string, input: UpdateGiftDelivery): Promise<void> {
    assertDeliverOn(input.deliverOn);
    const mine = and(eq(giftCards.id, id), eq(giftCards.purchaserId, userId), isNotNull(giftCards.paidAt));
    const [updated] = await this.db
      .update(giftCards)
      .set({ deliverOn: input.deliverOn, deliverTime: input.deliverTime })
      .where(
        and(
          mine,
          eq(giftCards.delivery, 'email'),
          isNull(giftCards.sentAt),
          isNull(giftCards.redeemedAt),
          isNull(giftCards.cancelledAt),
        ),
      )
      .returning({ id: giftCards.id });
    if (updated) {
      // Flyttet til nu eller tidligere: sendes med det samme.
      sendDueGiftsNow(this.queue, this.logger);
      return;
    }
    const [exists] = await this.db.select({ id: giftCards.id }).from(giftCards).where(mine);
    if (!exists) throw new NotFoundException();
    throw new ConflictException('The gift is already sent or redeemed');
  }

  // Køberen retter hilsenen og afsenderen, så længe canEditGreeting siger ja.
  // Betingelserne i where gentager reglen, så en ændring ikke vinder over
  // workeren eller en indløsning, der sker imens.
  async updateGreeting(userId: string, id: string, input: GiftGreeting): Promise<void> {
    const mine = and(eq(giftCards.id, id), eq(giftCards.purchaserId, userId), isNotNull(giftCards.paidAt));
    const [gift] = await this.db.select().from(giftCards).where(mine);
    if (!gift) throw new NotFoundException();
    if (!canEditGreeting({ status: giftStatus(gift as PaidGift), delivery: gift.delivery })) {
      throw new ConflictException('The gift is already sent, redeemed or expired');
    }
    const [updated] = await this.db
      .update(giftCards)
      .set({ fromName: input.fromName, message: input.message || null })
      .where(
        and(
          mine,
          isNull(giftCards.redeemedAt),
          isNull(giftCards.cancelledAt),
          or(eq(giftCards.delivery, 'print'), isNull(giftCards.sentAt)),
        ),
      )
      .returning({ id: giftCards.id });
    if (!updated) throw new ConflictException('The gift is already sent or redeemed');
  }

  async preview(userId: string, code: string, email?: string): Promise<GiftPreview> {
    const gift = await this.find(userId, code);
    // Køberens egne besøg tæller ikke som åbnet.
    if (gift.purchaserId !== userId) await this.markOpened(gift);
    return await this.toPreview(userId, gift, email);
  }

  // Første gang gaven åbnes på /gift/{code} (docs/DOMAIN.md, "Ordrer og
  // gaver"). Målt her i api'en, ikke med en sporingspixel i mailen.
  private async markOpened(gift: PaidGift): Promise<void> {
    if (gift.openedAt) return;
    await this.db
      .update(giftCards)
      .set({ openedAt: new Date() })
      .where(and(eq(giftCards.id, gift.id), isNull(giftCards.openedAt)));
  }

  // Landingssiden fra QR-koden: kun navnene og hilsenen, og om gaven kan
  // indløses. Forkerte koder tælles pr. IP.
  async publicPreview(ip: string, code: string): Promise<PublicGift> {
    const gift = await this.find(`ip:${ip}`, code);
    // Uden login ved vi ikke, hvem det er; det tæller som modtageren.
    await this.markOpened(gift);
    return {
      recipientName: gift.recipientName,
      fromName: gift.fromName,
      message: gift.message,
      state: gift.redeemedAt ? 'redeemed' : gift.cancelledAt ? 'cancelled' : isExpired(gift) ? 'expired' : 'open',
      expiresOn: giftExpiresOn(gift.paidAt, gift.issueReason),
      locale: gift.locale,
    };
  }

  // Idempotent for den, der allerede har indløst den.
  async redeem(userId: string, code: string, email?: string): Promise<GiftPreview> {
    const gift = await this.find(userId, code);
    if (!gift.redeemedAt && gift.cancelledAt) throw new GoneException('The gift is cancelled');
    if (!gift.redeemedAt && isExpired(gift)) throw new GoneException('The gift has expired');
    // redeemedAt og ikke redeemedBy: den er tom, når kontoen er slettet, men
    // gaven er stadig brugt. Kun en ikke-indløst, ikke annulleret kode opdateres, så to samtidige
    // indløsninger (eller en annullering) ikke begge vinder.
    const [redeemed] = gift.redeemedAt
      ? [gift]
      : await this.db
          .update(giftCards)
          .set({ redeemedBy: userId, redeemedAt: new Date() })
          .where(and(eq(giftCards.id, gift.id), isNull(giftCards.redeemedAt), isNull(giftCards.cancelledAt)))
          .returning();
    if (!redeemed || redeemed.redeemedBy !== userId) {
      throw new ConflictException('The gift is already redeemed');
    }
    const claimed = await grantGiftCredit(this.db, userId, await this.sample.basePrice());
    for (const giftId of claimed) this.thank(giftId);
    // Workeren takker køberen, men kun første gang. Gaven er indløst nu, så
    // svaret venter ikke på køen; uden Redis ville det ellers hænge.
    if (!gift.redeemedAt) this.thank(gift.id);
    return await this.toPreview(userId, redeemed as PaidGift, email);
  }

  // Workeren takker køberen. Svaret venter ikke på køen; uden Redis ville
  // det ellers hænge.
  private thank(giftId: string): void {
    this.queue
      .add(JOB_NAMES.giftRedeemed, { giftId })
      .catch((error: unknown) => this.logger.error(`Takkemail for gave ${giftId} kom ikke i kø`, error));
  }

  // En ukendt eller ubetalt kode tæller som en forkert kode. Nøglen er
  // brugerens id eller `ip:<adresse>`.
  private async find(key: string, code: string): Promise<PaidGift> {
    const now = Date.now();
    const miss = this.misses.get(key);
    if (miss && now - miss.since > MISS_WINDOW_MS) this.misses.delete(key);
    if ((this.misses.get(key)?.count ?? 0) >= MAX_MISSES) {
      throw new HttpException('Too many attempts', HttpStatus.TOO_MANY_REQUESTS);
    }
    const [gift] = await this.db
      .select()
      .from(giftCards)
      .where(and(eq(giftCards.code, code), isNotNull(giftCards.paidAt)));
    if (!gift) {
      const current = this.misses.get(key) ?? { count: 0, since: now };
      this.misses.set(key, { ...current, count: current.count + 1 });
      throw new NotFoundException('Unknown gift code');
    }
    return gift as PaidGift;
  }

  // `email` er den indloggede kontos mail. En print-gave har ingen modtagermail,
  // og uden mail på kontoen kan vi ikke sammenligne; så advares der ikke.
  private async toPreview(userId: string, gift: PaidGift, email?: string): Promise<GiftPreview> {
    const redeemed = gift.redeemedAt
      ? gift.redeemedBy === userId
        ? 'byYou'
        : 'byOther'
      : gift.cancelledAt
        ? 'cancelled'
        : isExpired(gift)
          ? 'expired'
          : 'no';
    const sentTo =
      gift.recipientEmail && email && gift.recipientEmail.trim().toLowerCase() !== email.trim().toLowerCase()
        ? gift.recipientEmail.trim()
        : null;
    return {
      fromName: gift.fromName,
      recipientName: gift.recipientName,
      message: gift.message,
      redeemed,
      expiresOn: giftExpiresOn(gift.paidAt, gift.issueReason),
      sentToOtherEmail: !!sentTo,
      sentTo,
      sentToHasAccount: !!sentTo && (await this.hasAccount(sentTo)),
    };
  }

  // Om der findes en konto med mailen, så "Skift konto" kan sende modtageren
  // til login i stedet for opret konto.
  private async hasAccount(email: string): Promise<boolean> {
    return (await userIdByEmail(this.db, email.toLowerCase(), { excludeAnonymous: true })) !== null;
  }
}
