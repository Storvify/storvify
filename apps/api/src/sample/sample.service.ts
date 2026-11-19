import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import { audioTracks, bookChapters, books, giftCards, orders, voices, type Db } from '@storvify/db';
import {
  BOOK_AUDIO_BUCKET,
  bookExtraPrice,
  bookPages,
  BASE_PAGES,
  QUEUES,
  STOCK_VOICES,
  teaserText,
  textAfterTeaser,
  type BookSample,
  type Checkout,
  type SampleVoice,
  type TeaserAudioJob,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Queue } from 'bullmq';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import Stripe from 'stripe';
import { ENV } from 'varlock/env';
import { BookAudioService, SIGNED_URL_SECONDS } from '../book-audio/book-audio.service';
import { BooksService } from '../books/books.service';
import { DB } from '../db/db.module';

/**
 * Smagsprøven og købet (docs/DOMAIN.md, "Smagsprøve og betaling"): brugeren
 * hører begyndelsen af kapitel 1 med egen stemme eller en af Storvifys,
 * vælger stemmen (VoiceService) og køber bogen med Stripe Checkout. Kun webhooken markerer bogen betalt.
 */
@Injectable()
export class SampleService {
  private readonly logger = new Logger(SampleService.name);
  private readonly stripe = new Stripe(ENV.STRIPE_SECRET_KEY);
  // Den hemmelige nøgle, fordi bucket'en er privat og uden policies.
  private readonly audio = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(BOOK_AUDIO_BUCKET);
  // Prisen ændres sjældent, så den hentes én gang pr. proces.
  private price: Promise<BookSample['price']> | null = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.audio) private readonly queue: Queue<TeaserAudioJob>,
    private readonly bookAudio: BookAudioService,
  ) {}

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

    return {
      chapterTitle: chapter.title,
      text: teaserText(chapter.content),
      rest: textAfterTeaser(chapter.content),
      readAloud,
      voices: choices,
      tracks,
      price: await this.bookPrice(book.templateId),
      // Før købet er kun kapitel 1 skrevet, så sidetallet følger bogtypen.
      pages: bookPages(book.templateId, book.extraPages),
      paid,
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
    if (queued) {
      // Samme job-id for samme bog og stemme, så et dobbeltklik ikke laver lyden to gange.
      await this.queue.add(
        'teaser',
        { bookId, voice },
        {
          jobId: `teaser_${bookId}_${voice}`,
          attempts: 2,
          backoff: { type: 'exponential', delay: 10_000 },
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    }
    return this.get(userId, bookId);
  }

  // Stripe Checkout for bogen. Ordren gemmes med sessionens id, så webhooken
  // kan finde den.
  async checkout(userId: string, bookId: string, appUrl: string): Promise<Checkout> {
    const { book, paid } = await this.sampleBook(userId, bookId);
    if (paid) throw new ConflictException('The book is already paid');
    const back = `${appUrl}/books/${bookId}/sample`;
    // Grundprisen er Stripe-prisen. En længere bog får en linje mere med det,
    // siderne ud over grundprisens koster (docs/DOMAIN.md, "Sider og pris").
    const extra = bookExtraPrice(book.templateId);
    const extraPages = bookPages(book.templateId) - BASE_PAGES;
    const base = await this.basePrice();
    if (extra > 0 && !base) throw new Error('Could not fetch the book price');
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        { price: ENV.STRIPE_PRICE_ID, quantity: 1 },
        ...(extra > 0 && base
          ? [
              {
                price_data: {
                  currency: base.currency,
                  unit_amount: extra * 100,
                  product_data: {
                    name:
                      book.locale === 'da'
                        ? `${extraPages} sider mere`
                        : `${extraPages} more pages`,
                  },
                },
                quantity: 1,
              },
            ]
          : []),
      ],
      success_url: `${back}?paid=1`,
      cancel_url: back,
      locale: book.locale,
      client_reference_id: bookId,
      metadata: { bookId, userId },
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    await this.db.insert(orders).values({ bookId, userId, stripeSessionId: session.id });
    return { url: session.url };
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
    if (
      event.type !== 'checkout.session.completed' &&
      event.type !== 'checkout.session.async_payment_succeeded'
    ) {
      return;
    }
    const session = event.data.object;
    if (session.payment_status !== 'paid') return;

    const paidAt = new Date();
    const paid = { paidAt, amount: session.amount_total, currency: session.currency, ...(await this.payment(session)) };
    await this.db.transaction(async (tx) => {
      const [order] = await tx
        .update(orders)
        .set(paid)
        .where(and(eq(orders.stripeSessionId, session.id), isNull(orders.paidAt)))
        .returning({ bookId: orders.bookId });
      if (!order) {
        // Ellers et gavebevis (GiftsService.checkout). Workeren sender det på datoen.
        const [gift] = await tx
          .update(giftCards)
          .set(paid)
          .where(and(eq(giftCards.stripeSessionId, session.id), isNull(giftCards.paidAt)))
          .returning({ id: giftCards.id });
        if (gift) this.logger.log(`Gift card ${gift.id} is paid`);
        return;
      }
      await tx
        .update(books)
        .set({ paidAt, status: 'ready' })
        .where(and(eq(books.id, order.bookId), isNull(books.paidAt)));
      this.logger.log(`Book ${order.bookId} is paid`);
    });
    // Før købet blev kun kapitel 1 skrevet (betalingsmuren). Nu skrives resten.
    // Oplæsningen starter kun, hvis teksten allerede er godkendt; ellers
    // starter den ved godkendelsen (ChaptersService.approve).
    // Uden for transaktionen og også ved en gentaget hændelse: fejler køen,
    // svarer webhooken med en fejl, og Stripe sender hændelsen igen.
    const [book] = await this.db
      .select({ bookId: orders.bookId })
      .from(orders)
      .where(and(eq(orders.stripeSessionId, session.id), isNotNull(orders.paidAt)));
    if (book) {
      await this.books.continueWriting(book.bookId);
      await this.bookAudio.start(book.bookId);
    }
  }

  // Betalingsmetoden og kvitteringen til "Ordrer og gaver". Fejler opslaget,
  // er købet stadig betalt; så mangler de bare på ordren.
  private async payment(session: Stripe.Checkout.Session): Promise<{ paymentMethod: string | null; receiptUrl: string | null }> {
    const id = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    if (!id) return { paymentMethod: null, receiptUrl: null };
    try {
      const intent = await this.stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] });
      const charge = typeof intent.latest_charge === 'object' ? intent.latest_charge : null;
      return { paymentMethod: charge?.payment_method_details?.type ?? null, receiptUrl: charge?.receipt_url ?? null };
    } catch (err) {
      this.logger.error(`Could not fetch the payment for ${session.id}: ${String(err)}`);
      return { paymentMethod: null, receiptUrl: null };
    }
  }

  // Hele prisen for en bog af den type: grundprisen plus det, længden koster.
  async bookPrice(templateId: string): Promise<BookSample['price']> {
    const base = await this.basePrice();
    return base && { ...base, amount: base.amount + bookExtraPrice(templateId) * 100 };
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
