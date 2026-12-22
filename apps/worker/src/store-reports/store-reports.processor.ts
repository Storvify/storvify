import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { storeReports, type Db } from '@storvify/db';
import { QUEUES } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, asc, eq, lte } from 'drizzle-orm';
import { DB } from '../db/db.module';
import { scheduleInProduction } from '../schedule';
import { purchaseAmounts, refundAmounts, type Amounts } from './amounts';
import { sendToApple } from './apple';
import { sendToGoogle } from './google';

type Report = typeof storeReports.$inferSelect;

/**
 * Melder salg og refusioner i mobilappen til Apple og Google (docs/DOMAIN.md,
 * "Køb i mobilappen"). Hvert 10. minut. En melding, der fejler, bliver
 * liggende og prøves igen næste gang; den stopper ikke de andre. Til sidst
 * fejler jobbet, så Sentry giver besked.
 */
@Processor(QUEUES.storeReports)
export class StoreReportsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(StoreReportsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.storeReports) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await scheduleInProduction(this.queue, 'send-store-reports', { every: 10 * 60 * 1000 });
  }

  async process(): Promise<void> {
    // Ældste først, så et salg meldes før sin refusion.
    const due = await this.db
      .select()
      .from(storeReports)
      .where(and(eq(storeReports.status, 'pending'), lte(storeReports.sendAfter, new Date())))
      .orderBy(asc(storeReports.sendAfter))
      .limit(100);
    let failed = 0;
    for (const report of due) {
      try {
        const amounts = await this.amounts(report);
        await (report.store === 'google' ? sendToGoogle(report, amounts) : sendToApple(report, amounts));
        await this.db
          .update(storeReports)
          .set({ status: 'sent', sentAt: new Date(), error: null })
          .where(eq(storeReports.id, report.id));
      } catch (error) {
        failed += 1;
        const { message } = error as Error;
        this.logger.error(`Report ${report.id} to ${report.store} failed: ${message}`);
        await this.db.update(storeReports).set({ error: message }).where(eq(storeReports.id, report.id));
      }
    }
    if (failed > 0) throw new Error(`${failed} of ${due.length} store reports failed`);
  }

  // En refusion regnes ud fra det, butikken allerede kender: salget og de
  // refusioner, der er meldt.
  private async amounts(report: Report): Promise<Amounts> {
    if (report.kind !== 'refund') return purchaseAmounts(report.amount);
    const [purchase] = await this.db.select().from(storeReports).where(eq(storeReports.id, report.purchaseId!));
    if (purchase?.status !== 'sent') throw new Error('The purchase has not been reported yet');
    const refunds = await this.db
      .select({ amount: storeReports.amount })
      .from(storeReports)
      .where(and(eq(storeReports.purchaseId, purchase.id), eq(storeReports.status, 'sent')));
    const refunded = refunds.reduce((sum, refund) => sum + refund.amount, 0);
    return refundAmounts(report.amount, purchase.amount - refunded - report.amount);
  }
}
