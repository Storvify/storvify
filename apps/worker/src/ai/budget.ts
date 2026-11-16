import { Logger } from '@nestjs/common';
import { aiUsage, type Db } from '@storvify/db';
import { UnrecoverableError, type Job } from 'bullmq';
import { and, eq, ne, sum } from 'drizzle-orm';
import { sendMail, SUPPORT_EMAIL } from '../mail/mail';
import type { AiHooks } from './steps';

/**
 * Loftet over AI-kald pr. bog i USD (docs/BOOK_PIPELINE.md). En 20-siders bog
 * koster ca. $4 i tekst, så loftet rammes kun, når noget gentager sig.
 */
export const AI_BUDGET_PER_BOOK_USD = 15;

const logger = new Logger('AiBudget');

/**
 * Hooks til en bogs AI-kald i workeren: før hvert kald tjekkes loftet, og
 * efter hvert kald logges prisen i ai_usage. Over loftet stopper jobbet uden
 * nye forsøg (UnrecoverableError), og trinnet bliver failed.
 */
export function bookAiHooks(db: Db, bookId: string): AiHooks {
  return {
    async before() {
      const spent = await spentOn(db, bookId);
      if (spent >= AI_BUDGET_PER_BOOK_USD) {
        logger.error(`Book ${bookId} reached the AI budget: $${spent.toFixed(2)}`);
        throw new UnrecoverableError(`AI budget reached ($${spent.toFixed(2)})`);
      }
    },
    async after(step, call) {
      await db.insert(aiUsage).values({ bookId, step, ...call });
      // Besked til os, kun i det kald, der krydser loftet, så det sker én gang pr. bog.
      const spent = await spentOn(db, bookId);
      if (spent >= AI_BUDGET_PER_BOOK_USD && spent - Number(call.cost) < AI_BUDGET_PER_BOOK_USD) {
        await sendMail({
          to: SUPPORT_EMAIL,
          subject: `Loftet pr. bog er nået: ${bookId}`,
          text: `Bogen ${bookId} har brugt $${spent.toFixed(2)} på AI og har nået loftet på $${AI_BUDGET_PER_BOOK_USD}. Det sidste trin var "${step}". Bogens jobs stopper nu uden nye forsøg.`,
        });
      }
    },
  };
}

// Loftet gælder teksten. Hele bogens lyd har sit eget loft (book-voicing.ts).
async function spentOn(db: Db, bookId: string): Promise<number> {
  const [row] = await db
    .select({ spent: sum(aiUsage.cost) })
    .from(aiUsage)
    .where(and(eq(aiUsage.bookId, bookId), ne(aiUsage.step, 'book_audio')));
  return Number(row?.spent ?? 0);
}

/** Sidste forsøg: loftet er nået, eller der er ikke flere forsøg tilbage. */
export function isFinalFailure(job: Job, err: unknown): boolean {
  return err instanceof UnrecoverableError || job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
}
