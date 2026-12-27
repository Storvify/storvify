import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { audioTracks, bookChapters, books, creditEntries, giftCards, orders, profiles, voices, type Db, type Tx } from '@storvify/db';
import {
  BOOK_AUDIO_BUCKET,
  bookPages,
  bookPath,
  BASE_PAGES,
  isAdult,
  isPageChoice,
  JOB_NAMES,
  pagesPrice,
  recommendedPages,
  QUEUES,
  STOCK_VOICES,
  teaserText,
  type AppPayment,
  type AppPaymentInput,
  type BookSample,
  type Checkout,
  type CheckoutInput,
  type SampleVoice,
  type Store,
  type TeaserAudioJob,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, desc, eq, exists, isNotNull, isNull, ne, or } from 'drizzle-orm';
import type Stripe from 'stripe';
import { ENV } from 'varlock/env';
import { BookAudioService, SIGNED_URL_SECONDS } from '../book-audio/book-audio.service';
import { BooksService } from '../books/books.service';
import { creditBalance, grantGiftCredit, linkGiftsToBook, releaseCredit, reserveCredit } from '../credits/credits';
import { DB, SUPABASE, type Supabase } from '../db/db.module';
import { enqueue } from '../queues/enqueue';
import { RefundsService } from '../refunds/refunds.service';
import { sendDueGiftsNow } from '../gifts/send-now';
import { queuePurchase, queueUnused } from '../store-reports/store-reports';
import { creditCouponName, extraPagesLine } from '../stripe/checkout-lines';
import { STRIPE } from '../stripe/stripe.module';
import { claimRequest, findPayerRequest, useUpRequests } from '../payers/payer-requests';
import { cancelBookIntents, releaseStaleIntents } from './payment-intents';
import { paymentPending } from './payment-pending';

/**
 * Smagsprøven og købet (docs/DOMAIN.md, "Smagsprøve og betaling"): brugeren
 * hører begyndelsen af kapitel 1 med egen stemme eller en af Storvifys,
 * vælger stemmen (VoiceService) og køber bogen. Kredit trækkes fra prisen
 * (docs/DOMAIN.md, "Kredit"); dækker den det hele, er bogen betalt med det
 * samme, ellers betales resten med Stripe Checkout, og kun webhooken markerer
 * bogen betalt.
 */
@Injectable()
export class SampleService {
  private readonly logger = new Logger(SampleService.name);
  // Prisen ændres sjældent, så den hentes én gang pr. proces.
  private price: Promise<BookSample['price']> | null = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.audio) private readonly queue: Queue<TeaserAudioJob>,
    @InjectQueue(QUEUES.gifts) private readonly gifts: Queue,
    @InjectQueue(QUEUES.orders) private readonly orderMails: Queue,
    private readonly bookAudio: BookAudioService,
    private readonly refunds: RefundsService,
    @Inject(STRIPE) private readonly stripe: Stripe,
    @Inject(SUPABASE) private readonly supabase: Supabase,
  ) {}

  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private get audio() {
    return this.supabase.storage.from(BOOK_AUDIO_BUCKET);
  }

  // Smagsprøven findes, når kapitel 1 er skrevet (get tjekker det), og bliver
  // ved efter købet, mens resten skrives og læses.
  private async sampleBook(userId: string, bookId: string) {
    const book = await this.books.getAsCreator(userId, bookId);
    if (!['sample', 'writing', 'review', 'voicing', 'ready'].includes(book.progress.stage)) {
      throw new ConflictException('The book has no sample yet');
    }
    const [row] = await this.db
      .select({ readAloud: books.readAloud, paidAt: books.paidAt, creatorId: books.creatorId })
      .from(books)
      .where(eq(books.id, bookId));
    if (!row) throw new ConflictException('The book has no sample yet');
    // Egen stemme kun, når skaberen har en stemmeprøve.
    const [voice] = await this.db
      .select({ userId: voices.userId })
      .from(voices)
      .where(and(eq(voices.userId, row.creatorId), isNotNull(voices.samplePath)));
    const choices: SampleVoice[] = voice ? ['own', ...STOCK_VOICES] : [...STOCK_VOICES];
    return { book, readAloud: row.readAloud ?? 'text', paid: row.paidAt !== null, choices };
  }

  async get(userId: string, bookId: string): Promise<BookSample> {
    const { book, readAloud, paid, choices } = await this.sampleBook(userId, bookId);
    const [chapter] = await this.db
      .select({ title: bookChapters.title, content: bookChapters.content })
      .from(bookChapters)
      .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.index, 0)));
    if (!chapter) throw new ConflictException('The book has no chapters');

    const rows = await this.db
      .select()
      .from(audioTracks)
      .where(eq(audioTracks.bookId, bookId));
    const tracks = await Promise.all(
      rows
        .filter((track) => choices.includes(track.voice))
        .map(async (track) => {
          let url: string | null = null;
          if (track.status === 'ready' && track.storagePath) {
            const { data } = await this.audio.createSignedUrl(track.storagePath, SIGNED_URL_SECONDS);
            url = data?.signedUrl ?? null;
          }
          return {
            voice: track.voice,
            status: track.status,
            url,
            durationMs: track.durationMs,
            words: track.words,
          };
        }),
    );

    const price = await this.bookPrice(book.templateId);
    await releaseStaleIntents(this.db, this.stripe, userId);
    if (price) await this.grantCredit(userId, await this.basePrice());
    return {
      chapterTitle: chapter.title,
      text: teaserText(chapter.content),
      readAloud,
      voices: choices,
      tracks,
      price,
      basePrice: await this.basePrice(),
      credit: price ? await creditBalance(this.db, userId, price.currency) : 0,
      // Før købet er kun kapitel 1 skrevet, så sidetallet følger bogtypen.
      pages: bookPages(book.templateId, book.extraPages),
      recommendedPages: recommendedPages(book.templateId, await this.books.toldMinutesPerTopic(bookId)),
      paid,
      paymentPending: !paid && (await paymentPending(this.db, this.stripe, bookId)),
    };
  }

  // Bestiller teaseren med en stemme. Findes den, sker der intet; er den
  // fejlet, prøves den igen.
  async requestVoice(userId: string, bookId: string, voice: SampleVoice): Promise<BookSample> {
    const { choices } = await this.sampleBook(userId, bookId);
    if (!choices.includes(voice)) throw new BadRequestException('The voice is not available');
    const [queued] = await this.db
      .insert(audioTracks)
      .values({ bookId, voice })
      .onConflictDoUpdate({
        target: [audioTracks.bookId, audioTracks.voice],
        set: { status: 'queued', error: null },
        setWhere: eq(audioTracks.status, 'failed'),
      })
      .returning({ id: audioTracks.id });
    if (queued) await this.queueTeaser(bookId, voice);
    return this.get(userId, bookId);
  }

  // Brugeren har indtalt en ny stemmeprøve, fordi teaseren med egen stemme
  // ikke lød som dem. Er den teaser bestilt, laves den om med den nye prøve.
  async redoOwnTeaser(bookId: string): Promise<void> {
    const [queued] = await this.db
      .update(audioTracks)
      .set({ status: 'queued', error: null })
      .where(and(eq(audioTracks.bookId, bookId), eq(audioTracks.voice, 'own')))
      .returning({ id: audioTracks.id });
    if (queued) await this.queueTeaser(bookId, 'own');
  }

  // Samme job-id for samme bog og stemme, så et dobbeltklik ikke laver lyden to gange.
  private async queueTeaser(bookId: string, voice: SampleVoice) {
    await enqueue(
      this.queue.add(
        'teaser',
        { bookId, voice },
        {
          jobId: `teaser_${bookId}_${voice}`,
          attempts: 2,
          backoff: { type: 'exponential', delay: 10_000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      ),
    );
  }

  /** Er bogen klar til at blive købt i den længde? Ellers kastes der. */
  async choosePages(creatorId: string, bookId: string, pages?: number) {
    const { book, paid } = await this.sampleBook(creatorId, bookId);
    if (paid) throw new ConflictException('The book is already paid');
    // Længden vælges mellem bogtypens og den, materialet kan bære
    // (docs/DOMAIN.md, "Sider og pris").
    const chosen = pages ?? bookPages(book.templateId);
    if (!isPageChoice(book.templateId, await this.books.toldMinutesPerTopic(bookId), chosen)) {
      throw new BadRequestException('The length is not available');
    }
    return { book, chosen };
  }

  // Skaberen betaler selv, eller en voksen gør det (docs/DOMAIN.md, "En voksen
  // betaler"). Den voksne betaler hele prisen for den længde, skaberen valgte.
  private async payerFor(userId: string, bookId: string) {
    const request = await findPayerRequest(this.db, userId, bookId);
    if (!request) return null;
    if (request.usedUp) throw new ConflictException('The book is already paid');
    if (!isAdult(await this.birthDate(userId))) throw new ForbiddenException('Only an adult can pay for others');
    await claimRequest(this.db, request.id, userId);
    return request;
  }

  private async birthDate(userId: string): Promise<string | null> {
    const [profile] = await this.db
      .select({ birthDate: profiles.birthDate })
      .from(profiles)
      .where(eq(profiles.id, userId));
    return profile?.birthDate ?? null;
  }

  // Fælles for købet på web og i mobilappen: længden tjekkes, ældre køb
  // stoppes, ordren oprettes, og kreditten reserveres. due 0: kreditten
  // betalte det hele, og bogen er betalt.
  private async openOrder(
    userId: string,
    bookId: string,
    input: {
      pages?: number;
      useCredit: boolean;
      waiveWithdrawal: boolean;
      store?: Store | null;
      storeToken?: string | null;
      // Kun gavekort: brugeren må ikke betale det, kreditten ikke dækker.
      creditOnly?: boolean;
    },
  ) {
    const payer = await this.payerFor(userId, bookId);
    const { book, chosen } = await this.choosePages(payer?.creatorId ?? userId, bookId, payer?.pages ?? input.pages);
    // Grundprisen er Stripe-prisen. En længere bog får en linje mere med det,
    // siderne ud over grundprisens koster.
    const extraPages = chosen - BASE_PAGES;
    const bookExtraPages = chosen - bookPages(book.templateId);
    const base = await this.basePrice();
    if (!base) throw new Error('Could not fetch the book price');
    const total = pagesPrice(base.amount, chosen);

    await this.grantCredit(userId, base);
    // Et tidligere køb, der ikke blev betalt, kan holde på kreditten.
    await this.cancelOpenCheckouts(userId, bookId);
    await cancelBookIntents(this.db, this.stripe, bookId);
    await releaseStaleIntents(this.db, this.stripe, userId);

    const { orderId, credit } = await this.db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({
          bookId,
          userId,
          template: book.templateId,
          withdrawalWaivedAt: input.waiveWithdrawal ? new Date() : null,
          store: input.store ?? null,
          storeToken: input.storeToken ?? null,
        })
        .returning();
      const credit = input.useCredit && !payer ? await reserveCredit(tx, userId, order!.id, base.currency, total) : 0;
      // Fejlen ruller ordren og den reserverede kredit tilbage.
      if (input.creditOnly && credit < total) throw new ForbiddenException('Too young to pay in the app');
      if (credit === total) {
        await tx
          .update(orders)
          .set({ paidAt: new Date(), amount: 0, currency: base.currency })
          .where(eq(orders.id, order!.id));
        await this.markBookPaid(tx, order!.id, bookId, userId, bookExtraPages);
      }
      await queueUnused(tx, order!);
      return { orderId: order!.id, credit };
    });
    if (credit === total) {
      this.logger.log(`Book ${bookId} is paid with credit`);
      await this.afterPaid(bookId, orderId);
    }
    return { book, base, orderId, credit, due: total - credit, extraPages, bookExtraPages, byPayer: payer !== null };
  }

  // Købet i mobilappen (docs/DOMAIN.md, "Køb i mobilappen"): appen åbner
  // Stripes ark med clientSecret, og webhooken markerer bogen betalt.
  async pay(userId: string, bookId: string, input: AppPaymentInput, email?: string): Promise<AppPayment> {
    // Apple kræver en forældrespærring, hvis yngre får betalingen tilbudt
    // (docs/DOMAIN.md, "Køb i mobilappen"). Google har ikke kravet.
    const creditOnly = input.store !== 'google' && !isAdult(await this.birthDate(userId));
    const { base, orderId, due, bookExtraPages } = await this.openOrder(userId, bookId, { ...input, creditOnly });
    if (due === 0) return { paid: true, clientSecret: null };
    let intent: Stripe.PaymentIntent;
    try {
      intent = await this.stripe.paymentIntents.create(
        {
          amount: due,
          currency: base.currency,
          // Metoderne vælges i Stripe-dashboardet, som på web.
          automatic_payment_methods: { enabled: true },
          receipt_email: email,
          metadata: { bookId, userId, orderId, extraPages: String(bookExtraPages) },
        },
        { idempotencyKey: `order_${orderId}` },
      );
      if (!intent.client_secret) throw new Error('Stripe returned no client secret');
      await this.db.update(orders).set({ stripePaymentIntentId: intent.id }).where(eq(orders.id, orderId));
    } catch (err) {
      await releaseCredit(this.db, orderId);
      await this.db.delete(orders).where(eq(orders.id, orderId));
      throw err;
    }
    return { paid: false, clientSecret: intent.client_secret };
  }

  // Køb af bogen. Kreditten reserveres til ordren; dækker den hele prisen,
  // er bogen betalt nu. Ellers betales resten med Stripe Checkout, og ordren
  // gemmes med sessionens id, så webhooken kan finde den.
  // Uden pages købes bogtypens længde (ældre apps). Med embedded betales i
  // appen med Payment Element (Checkout Sessions, ui_mode elements); ellers
  // på Stripes egen side.
  async checkout(
    userId: string,
    bookId: string,
    appUrl: string,
    { pages, embedded = false, useCredit = true, waiveWithdrawal = false }: CheckoutInput = {},
    email?: string,
  ): Promise<Checkout> {
    const { book, base, orderId, credit, due, extraPages, bookExtraPages, byPayer } = await this.openOrder(userId, bookId, {
      pages,
      useCredit,
      waiveWithdrawal,
    });
    const back = `${appUrl}${bookPath(bookId, byPayer ? 'pay' : 'sample')}`;
    if (due === 0) return { url: `${back}?paid=1`, clientSecret: null };

    let session: Stripe.Checkout.Session;
    try {
      const discounts =
        credit > 0
          ? [
              {
                coupon: (
                  await this.stripe.coupons.create({
                    amount_off: credit,
                    currency: base.currency,
                    duration: 'once',
                    max_redemptions: 1,
                    name: creditCouponName(book.locale),
                  })
                ).id,
              },
            ]
          : undefined;
      session = await this.stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [
          { price: ENV.STRIPE_PRICE_ID, quantity: 1 },
          ...extraPagesLine(book.locale, extraPages, base.currency),
        ],
        discounts,
        // Reserveret kredit holdes kun en halv time (Stripes korteste), så en
        // opgivet betaling ikke låser den længe. Webhooken frigiver den.
        expires_at: credit > 0 ? Math.floor(Date.now() / 1000) + 31 * 60 : undefined,
        ...(embedded
          ? { ui_mode: 'elements' as const, return_url: `${back}?paid=1`, customer_email: email }
          : { success_url: `${back}?paid=1`, cancel_url: back }),
        locale: book.locale,
        client_reference_id: bookId,
        // extraPages: siderne oven i bogtypens, som bogen får, når den er betalt.
        metadata: { bookId, userId, orderId, extraPages: String(bookExtraPages) },
      });
      if (embedded ? !session.client_secret : !session.url) throw new Error('Stripe returned no checkout session');
    } catch (err) {
      await releaseCredit(this.db, orderId);
      await this.db.delete(orders).where(eq(orders.id, orderId));
      throw err;
    }
    await this.db.update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, orderId));
    return embedded
      ? { url: `${back}?paid=1`, clientSecret: session.client_secret }
      : { url: session.url!, clientSecret: null };
  }

  // Kredit for brugerens gaver. Gaver, der lige er indløst via mailen, får
  // workeren til at takke køberen, som ved en indløst kode.
  private async grantCredit(userId: string, base: BookSample['price']): Promise<void> {
    for (const giftId of await grantGiftCredit(this.db, userId, base)) {
      this.gifts
        .add(JOB_NAMES.giftRedeemed, { giftId })
        .catch((error: unknown) => this.logger.error(`Takkemail for gave ${giftId} kom ikke i kø`, error));
    }
  }

  // Stopper ubetalte køb af bogen, der har reserveret kredit, så kreditten kan
  // bruges i det nye, og køb, en anden har åbent, så to ikke betaler for den
  // samme bog. Er et af dem betalt imens, er bogen betalt.
  private async cancelOpenCheckouts(userId: string, bookId: string): Promise<void> {
    const open = await this.db
      .select({ id: orders.id, sessionId: orders.stripeSessionId })
      .from(orders)
      .where(
        and(
          eq(orders.bookId, bookId),
          isNull(orders.paidAt),
          isNotNull(orders.stripeSessionId),
          or(
            ne(orders.userId, userId),
            exists(this.db.select({ id: creditEntries.id }).from(creditEntries).where(eq(creditEntries.orderId, orders.id))),
          ),
        ),
      );
    for (const order of open) {
      const session = await this.stripe.checkout.sessions.retrieve(order.sessionId!);
      if (session.status === 'complete') throw new ConflictException('The book is already paid');
      if (session.status === 'open') await this.stripe.checkout.sessions.expire(session.id);
      await releaseCredit(this.db, order.id);
    }
  }

  // Bogen er betalt: gaver, hvis kredit betalte den, peger på bogen.
  // Kortbetalingens ordre oprettes, når betalingssiden åbner, før fluebenet
  // er sat. Fluebenet gemmes derfor lige før Stripe bekræfter betalingen, på
  // den nyeste ubetalte ordre for bogen: den, siden viser. Ældre er stoppet.
  async waiveWithdrawal(userId: string, bookId: string): Promise<void> {
    const [order] = await this.db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.bookId, bookId), eq(orders.userId, userId), isNull(orders.paidAt)))
      .orderBy(desc(orders.createdAt))
      .limit(1);
    if (!order) throw new NotFoundException('No open purchase');
    await this.db.update(orders).set({ withdrawalWaivedAt: new Date() }).where(eq(orders.id, order.id));
  }

  private async markBookPaid(
    tx: Tx,
    orderId: string,
    bookId: string,
    userId: string,
    extraPages: number,
  ): Promise<void> {
    // Den valgte længde: resten af bogen skrives til den.
    await tx
      .update(books)
      .set({ paidAt: new Date(), status: 'ready', extraPages })
      .where(and(eq(books.id, bookId), isNull(books.paidAt)));
    await linkGiftsToBook(tx, orderId, bookId, userId);
    await useUpRequests(tx, bookId);
  }

  // Før købet blev kun kapitel 1 skrevet (betalingsmuren). Nu skrives resten.
  // Oplæsningen starter kun, hvis teksten allerede er godkendt; ellers
  // starter den ved godkendelsen (ChaptersService.approve).
  private async afterPaid(bookId: string, orderId: string): Promise<void> {
    await this.books.continueWriting(bookId);
    await this.bookAudio.start(bookId);
    // Ordrebekræftelsen (workeren). Samme job-id pr. ordre, og jobbet bliver
    // liggende en uge, så en gentaget hændelse fra Stripe ikke sender den igen.
    await enqueue(
      this.orderMails.add(
        JOB_NAMES.orderPaid,
        { orderId },
        {
          jobId: `order-paid_${orderId}`,
          attempts: 5,
          backoff: { type: 'exponential', delay: 30_000 },
          removeOnComplete: { age: 7 * 24 * 3600 },
          removeOnFail: { age: 7 * 24 * 3600 },
        },
      ),
    );
  }

  // Webhooken er eneste sandhed for betaling (docs/DOMAIN.md). Idempotent:
  // Stripe kan sende samme hændelse flere gange.
  async webhook(payload: Buffer, signature: string): Promise<void> {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, ENV.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new BadRequestException('Invalid signature');
    }
    // Refusioner (charge.refunded og refund.*) håndteres af RefundsService.
    if (await this.refunds.webhook(event)) return;
    // Køb i mobilappen. En Checkout-session sender også payment_intent.succeeded,
    // men dens id står ikke på en ordre, så den springes over.
    if (event.type === 'payment_intent.canceled') {
      const [order] = await this.db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.stripePaymentIntentId, event.data.object.id), isNull(orders.paidAt)));
      if (order) await releaseCredit(this.db, order.id);
      return;
    }
    if (event.type === 'payment_intent.succeeded') return this.intentPaid(event.data.object);
    // Et køb, der ikke blev betalt, giver den reserverede kredit tilbage.
    if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
      const [order] = await this.db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.stripeSessionId, event.data.object.id), isNull(orders.paidAt)));
      if (order) await releaseCredit(this.db, order.id);
      return;
    }
    if (
      event.type !== 'checkout.session.completed' &&
      event.type !== 'checkout.session.async_payment_succeeded'
    ) {
      return;
    }
    const session = event.data.object;
    if (session.payment_status !== 'paid') return;

    const paidAt = new Date();
    const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    const paid = { paidAt, amount: session.amount_total, currency: session.currency, ...(await this.payment(intentId ?? null)) };
    let giftPaid = false;
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set(paid)
        .where(and(eq(orders.stripeSessionId, session.id), isNull(orders.paidAt)))
        .returning({ id: orders.id, bookId: orders.bookId, userId: orders.userId });
      if (!order) {
        // Ellers et gavebevis (GiftsService.checkout). Workeren sender det på datoen.
        const [gift] = await tx
          .update(giftCards)
          .set(paid)
          .where(and(eq(giftCards.stripeSessionId, session.id), isNull(giftCards.paidAt)))
          .returning({ id: giftCards.id });
        if (gift) {
          this.logger.log(`Gift card ${gift.id} is paid`);
          giftPaid = true;
        }
        return;
      }
      // Et ubetalt køb slettes med bogen og kontoen, så de er her altid.
      if (!order.bookId || !order.userId) return;
      // Køb fra før valget af længde har ingen extraPages: bogtypens længde.
      await this.markBookPaid(tx, order.id, order.bookId, order.userId, Number(session.metadata?.extraPages ?? 0) || 0);
      this.logger.log(`Book ${order.bookId} is paid`);
    });
    // Efter transaktionen, så workeren ser gaven som betalt. Skal den sendes nu, går den med det samme.
    if (giftPaid) sendDueGiftsNow(this.gifts, this.logger);
    // Uden for transaktionen og også ved en gentaget hændelse: fejler køen,
    // svarer webhooken med en fejl, og Stripe sender hændelsen igen.
    const [book] = await this.db
      .select({ bookId: orders.bookId, orderId: orders.id })
      .from(orders)
      .where(and(eq(orders.stripeSessionId, session.id), isNotNull(orders.paidAt)));
    if (book?.bookId) await this.afterPaid(book.bookId, book.orderId);
  }

  // Idempotent som resten af webhooken: afterPaid kører også ved en gentaget
  // hændelse, så et job, der ikke kom i kø, lægges igen.
  private async intentPaid(intent: Stripe.PaymentIntent): Promise<void> {
    const mine = eq(orders.stripePaymentIntentId, intent.id);
    const [known] = await this.db.select({ id: orders.id }).from(orders).where(mine);
    if (!known) return;
    const details = await this.payment(intent.id);
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set({ paidAt: new Date(), amount: intent.amount_received, currency: intent.currency, ...details })
        .where(and(mine, isNull(orders.paidAt)))
        .returning();
      if (!order?.bookId || !order.userId) return;
      await this.markBookPaid(tx, order.id, order.bookId, order.userId, Number(intent.metadata.extraPages ?? 0) || 0);
      await queuePurchase(tx, order);
      this.logger.log(`Book ${order.bookId} is paid in the app`);
    });
    const [paid] = await this.db
      .select({ id: orders.id, bookId: orders.bookId })
      .from(orders)
      .where(and(mine, isNotNull(orders.paidAt)));
    if (paid?.bookId) await this.afterPaid(paid.bookId, paid.id);
  }

  // Betalingsmetoden og kvitteringen til "Ordrer og gaver". Fejler opslaget,
  // er købet stadig betalt; så mangler de bare på ordren.
  private async payment(id: string | null): Promise<{ paymentMethod: string | null; receiptUrl: string | null }> {
    if (!id) return { paymentMethod: null, receiptUrl: null };
    try {
      const intent = await this.stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] });
      const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
      return { paymentMethod: charge?.payment_method_details?.type ?? null, receiptUrl: charge?.receipt_url ?? null };
    } catch (err) {
      this.logger.error(`Could not fetch the payment ${id}: ${String(err)}`);
      return { paymentMethod: null, receiptUrl: null };
    }
  }

  // Hele prisen for en bog af den type: grundprisen plus det, længden koster.
  async bookPrice(templateId: string): Promise<BookSample['price']> {
    const base = await this.basePrice();
    return base && { ...base, amount: pagesPrice(base.amount, bookPages(templateId)) };
  }

  // Grundprisen fra Stripe (10 sider). Gavebeviset koster det samme.
  basePrice(): Promise<BookSample['price']> {
    this.price ??= this.stripe.prices
      .retrieve(ENV.STRIPE_PRICE_ID)
      .then((price) =>
        price.unit_amount === null ? null : { amount: price.unit_amount, currency: price.currency },
      )
      .catch((err: unknown) => {
        this.logger.error(`Could not fetch the book price: ${String(err)}`);
        this.price = null;
        return null;
      });
    return this.price;
  }
}
