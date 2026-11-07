import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { aiUsage, storyBibles, storyFacts, type Db } from '@storvify/db';
import { getPrompt } from '@storvify/prompts';
import { ExtractFactsJobSchema, FactKindSchema, QUEUES, quoteInSource } from '@storvify/shared';
import type { Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { claude, claudeCost, CLAUDE_MODEL } from '../ai/claude';
import { loadAnswers, loadBook } from '../ai/book-context';
import { DB } from '../db/db.module';

const OutputSchema = z.object({
  facts: z.array(
    z.object({
      kind: FactKindSchema,
      value: z.string(),
      detail: z.string(),
      quote: z.string(),
      // Svarenes mærker fra prompten, fx "S3".
      sources: z.array(z.string()),
    }),
  ),
});

/**
 * Udtrækker bogens story bible fra alle transskriberede svar og minder
 * (docs/BOOK_PIPELINE.md, fase 2). Hvert faktum skal citere et af sine svar
 * ordret; står citatet der ikke, markeres faktum, så brugeren tjekker det.
 * Det tjek gør Jev senere (dansk-testen). Kører jobbet igen, erstattes
 * fakta, så det er idempotent.
 */
@Processor(QUEUES.facts)
export class FactsProcessor extends WorkerHost {
  private readonly logger = new Logger(FactsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = ExtractFactsJobSchema.parse(job.data);
    try {
      await this.extract(bookId);
    } catch (err) {
      // Sidste forsøg: brugeren skal kunne se fejlen og starte igen.
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.db
          .update(storyBibles)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(storyBibles.bookId, bookId));
      }
      throw err;
    }
  }

  private async extract(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    if (!book) return;
    const { byLabel, text: transcript } = await loadAnswers(this.db, book, bookId);

    const prompt = getPrompt('story-bible', book.language);
    const response = await claude.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 32000,
      // Afviser modellen, kører API'et det samme kald på en anden model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high', format: betaZodOutputFormat(OutputSchema) },
      system: prompt.system,
      messages: [
        {
          role: 'user',
          content: prompt.render({ narrator: book.narrator, transcript }),
        },
      ],
    });
    if (response.stop_reason === 'refusal') throw new Error('The model refused the transcript');
    if (response.stop_reason === 'max_tokens') throw new Error('The facts did not fit max_tokens');
    if (!response.parsed_output) throw new Error('The model returned no facts');

    const facts = response.parsed_output.facts.flatMap((fact) => {
      const sources = fact.sources.flatMap((label) => byLabel.get(label) ?? []);
      // Et faktum uden et svar, der findes, kan ikke spores og kommer ikke med.
      if (sources.length === 0) return [];
      return {
        bookId,
        kind: fact.kind,
        value: fact.value,
        detail: fact.detail.trim() || null,
        quote: fact.quote,
        sourceMessageIds: sources.map((s) => s.id),
        supported: sources.some((s) => quoteInSource(fact.quote, s.content)),
      };
    });

    await this.db.transaction(async (tx) => {
      await tx.delete(storyFacts).where(eq(storyFacts.bookId, bookId));
      if (facts.length > 0) await tx.insert(storyFacts).values(facts);
      await tx
        .update(storyBibles)
        .set({ status: 'review', error: null, promptVersion: `${prompt.id}@${prompt.version}` })
        .where(eq(storyBibles.bookId, bookId));
      await tx.insert(aiUsage).values({
        bookId,
        step: 'story_bible',
        // Ved en fallback er det den model, der svarede.
        model: response.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cost: claudeCost(response.usage),
      });
    });
    this.logger.log(`Extracted ${facts.length} facts for book ${bookId}`);
  }
}
