import { Logger } from '@nestjs/common';
import { aiUsage, type Db } from '@storvify/db';
import { UnrecoverableError, type Job } from 'bullmq';
import { eq, sum } from 'drizzle-orm';
import { claudeCost } from './claude';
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
      const [row] = await db
        .select({ spent: sum(aiUsage.cost) })
        .from(aiUsage)
        .where(eq(aiUsage.bookId, bookId));
      const spent = Number(row?.spent ?? 0);
      if (spent >= AI_BUDGET_PER_BOOK_USD) {
        logger.error(`Book ${bookId} reached the AI budget: $${spent.toFixed(2)}`);
        throw new UnrecoverableError(`AI budget reached ($${spent.toFixed(2)})`);
      }
    },
    async after(step, response) {
      await db.insert(aiUsage).values({
        bookId,
        step,
        // Ved en fallback er det den model, der svarede.
        model: response.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cost: claudeCost(response.usage),
      });
    },
  };
}

/** Sidste forsøg: loftet er nået, eller der er ikke flere forsøg tilbage. */
export function isFinalFailure(job: Job, err: unknown): boolean {
  return err instanceof UnrecoverableError || job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
}
