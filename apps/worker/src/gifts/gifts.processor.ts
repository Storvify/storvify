import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { giftCards, type Db } from '@storvify/db';
import { giftToday, QUEUES, type Locale } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, eq, isNotNull, isNull, lte } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import da from '../mail/i18n/da.json';
import en from '../mail/i18n/en.json';
import { sendMail } from '../mail/mail';

const SEND_DUE_GIFTS = 'send-due-gifts';
const MESSAGES: Record<Locale, Record<string, string>> = { da, en };

/**
 * Sender betalte gavebeviser til modtageren, når den valgte dato (dansk tid)
 * er nået (docs/DOMAIN.md, "Gavekort"). Kører hvert 5. minut, så en gave til
 * i dag kommer kort efter betalingen. En mail, der fejler, prøves igen næste
 * gang. En gave, der er indløst før datoen, sendes ikke.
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

  async process(): Promise<void> {
    const due = await this.db
      .select()
      .from(giftCards)
      .where(
        and(
          isNotNull(giftCards.paidAt),
          isNull(giftCards.sentAt),
          isNull(giftCards.redeemedAt),
          lte(giftCards.deliverOn, giftToday()),
        ),
      );
    for (const gift of due) {
      const messages = MESSAGES[gift.locale];
      const fill = (key: string) =>
        (messages[key] ?? '')
          .replaceAll('{from}', gift.fromName)
          .replaceAll('{recipient}', gift.recipientName)
          .replaceAll('{code}', gift.code)
          .replaceAll('{url}', `${ENV.APP_URL}/gift/${gift.code}`);
      // Køberens hilsen står under indledningen, kun hvis der er en.
      const note = gift.message ? `\n\n${fill('gift.message')}\n${gift.message}` : '';
      const sent = await sendMail({
        to: gift.recipientEmail,
        subject: fill('gift.subject'),
        text: fill('gift.text').replace('{message}', note),
      });
      if (!sent) continue;
      await this.db.update(giftCards).set({ sentAt: new Date() }).where(eq(giftCards.id, gift.id));
      this.logger.log(`Sent gift card ${gift.id}`);
    }
  }
}
