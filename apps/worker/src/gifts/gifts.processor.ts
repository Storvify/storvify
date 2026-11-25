import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { giftCards, type Db } from '@storvify/db';
import {
  giftCopyMail,
  giftMail,
  giftThanksMail,
  giftTimeNow,
  giftToday,
  mailAsset,
  QUEUES,
  SEND_DUE_GIFTS,
  TEST_GUIDE_PDF,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job, Queue } from 'bullmq';
import { and, eq, isNotNull, isNull, lt, lte, or } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { sendMail } from '../mail/mail';

// Lægges af api'en, når en gave indløses første gang.
const GIFT_REDEEMED = 'gift-redeemed';

const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/**
 * Gavekortenes mails (docs/DOMAIN.md, "Gavekort"). Hvert 5. minut, og med det
 * samme, når api'en lægger jobbet i køen, sendes betalte gaver, der skal på mail, når den valgte dato og det valgte klokkeslæt
 * (dansk tid) er nået. En mail, der fejler, prøves igen næste gang. En gave, der er
 * indløst før datoen, sendes ikke, og en print-gave sendes aldrig. Køberen
 * får en kopi, hvis køberen bad om det, og en tak-mail, når gaven indløses.
 */
@Processor(QUEUES.gifts)
export class GiftsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(GiftsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.gifts) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await this.queue.upsertJobScheduler(SEND_DUE_GIFTS, { every: 5 * 60 * 1000 });
  }

  async process(job: Job<{ giftId?: string }>): Promise<void> {
    if (job.name === GIFT_REDEEMED && job.data.giftId) return this.thank(job.data.giftId);
    if (job.name === SEND_DUE_GIFTS) return this.sendDue();
  }

  private async sendDue(): Promise<void> {
    const today = giftToday();
    const due = await this.db
      .select()
      .from(giftCards)
      .where(
        and(
          isNotNull(giftCards.paidAt),
          isNull(giftCards.sentAt),
          isNull(giftCards.redeemedAt),
          // Annulleret fra admin (#86).
          isNull(giftCards.cancelledAt),
          eq(giftCards.delivery, 'email'),
          // Samme regel som giftSendsNow i shared, så appen viser det, workeren gør.
          or(
            lt(giftCards.deliverOn, today),
            and(eq(giftCards.deliverOn, today), lte(giftCards.deliverTime, giftTimeNow())),
          ),
        ),
      );
    for (const gift of due) {
      if (!gift.recipientEmail) continue;
      const test = gift.issueReason === 'test';
      // Testmailen er fra support, så svar lander i Henvendelser i admin.
      const sent = await sendMail({
        to: gift.recipientEmail,
        from: test ? 'support' : 'noreply',
        ...giftMail(gift, ENV.APP_URL),
        ...(test && { attachments: await this.testGuide() }),
      });
      if (!sent) continue;
      await this.db.update(giftCards).set({ sentAt: new Date() }).where(eq(giftCards.id, gift.id));
      this.logger.log(`Sent gift card ${gift.id}`);
      if (gift.copyToBuyer && gift.purchaserId) {
        const email = await this.buyerEmail(gift.purchaserId);
        // Kopien er en ekstra; går den galt, er gaven stadig sendt.
        if (email) await sendMail({ to: email, from: 'noreply', ...giftCopyMail(gift, ENV.APP_URL) });
      }
    }
  }

  /**
   * Testguiden som vedhæftet fil ved siden af linket i testmailen. Hentes fra
   * api'en, så PDF'en kun ligger ét sted. Kan den ikke hentes, sendes mailen
   * uden, for linket står stadig i den.
   */
  private async testGuide(): Promise<{ name: string; content: string }[]> {
    try {
      const response = await fetch(mailAsset(TEST_GUIDE_PDF));
      if (!response.ok) throw new Error(`status ${response.status}`);
      const content = Buffer.from(await response.arrayBuffer()).toString('base64');
      return [{ name: 'Brugertest af Storvify.pdf', content }];
    } catch (error) {
      this.logger.warn(`Testguiden kom ikke med som fil: ${(error as Error).message}`);
      return [];
    }
  }

  private async thank(giftId: string): Promise<void> {
    const [gift] = await this.db.select().from(giftCards).where(eq(giftCards.id, giftId));
    if (!gift?.purchaserId) return;
    const email = await this.buyerEmail(gift.purchaserId);
    if (email) await sendMail({ to: email, from: 'noreply', ...giftThanksMail(gift, ENV.APP_URL) });
  }

  private async buyerEmail(userId: string): Promise<string | null> {
    const { data, error } = await supabase.auth.admin.getUserById(userId);
    if (!data.user?.email) {
      this.logger.error(`No email for user ${userId}: ${error?.message ?? 'no email'}`);
      return null;
    }
    return data.user.email;
  }
}
