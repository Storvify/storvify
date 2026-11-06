import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  aiUsage,
  books,
  interviewMessages,
  interviewSessions,
  profiles,
  storyBibles,
  storyFacts,
  type Db,
} from '@storvify/db';
import { getPrompt, getTemplate } from '@storvify/prompts';
import { ExtractFactsJobSchema, FactKindSchema, QUEUES, quoteInSource } from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { z } from 'zod';
import { DB } from '../db/db.module';

// docs/BOOK_PIPELINE.md: Opus til story bible.
const MODEL = 'claude-opus-5-5';
// USD pr. mio. tokens (Claude Opus 5.5), til ai_usage.
const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 };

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
  private readonly client = new Anthropic({ apiKey: ENV.ANTHROPIC_API_KEY });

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
    const [book] = await this.db
      .select({
        language: books.language,
        template: books.template,
        templateVersion: books.templateVersion,
        narrator: profiles.name,
      })
      .from(books)
      .innerJoin(profiles, eq(profiles.id, books.creatorId))
      .where(eq(books.id, bookId));
    if (!book) return;

    const messages = await this.db
      .select({
        id: interviewMessages.id,
        topicKey: interviewMessages.topicKey,
        content: interviewMessages.content,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .where(and(eq(interviewSessions.bookId, bookId), isNotNull(interviewMessages.content)))
      .orderBy(asc(interviewMessages.createdAt));

    // Svarene får korte mærker, så modellen ikke skal gengive uuid'er.
    const topics = new Map(
      getTemplate(book.template, book.templateVersion).chapters.map((c) => [
        c.key,
        c.title[book.language],
      ]),
    );
    const labelled = messages.map((m, i) => ({ ...m, label: `S${i + 1}` }));
    const transcript = labelled
      .map((m) => {
        const topic = m.topicKey ? topics.get(m.topicKey) : undefined;
        return `[${m.label}]${topic ? ` (${topic})` : ''}\n${m.content}`;
      })
      .join('\n\n');

    const prompt = getPrompt('story-bible', book.language);
    const response = await this.client.beta.messages.parse({
      model: MODEL,
      max_tokens: 32000,
      // Afviser modellen, kører API'et det samme kald på en anden model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high', format: betaZodOutputFormat(OutputSchema) },
      system: prompt.system,
      messages: [
        {
          role: 'user',
          content: prompt.render({ narrator: book.narrator ?? '', transcript }),
        },
      ],
    });
    if (response.stop_reason === 'refusal') throw new Error('The model refused the transcript');
    if (response.stop_reason === 'max_tokens') throw new Error('The facts did not fit max_tokens');
    if (!response.parsed_output) throw new Error('The model returned no facts');

    const byLabel = new Map(labelled.map((m) => [m.label, m]));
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
        supported: sources.some((s) => quoteInSource(fact.quote, s.content ?? '')),
      };
    });

    const usage = response.usage;
    const cost =
      (usage.input_tokens * PRICE.input +
        (usage.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
        (usage.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
        usage.output_tokens * PRICE.output) /
      1_000_000;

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
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
        cost: cost.toFixed(6),
      });
    });
    this.logger.log(`Extracted ${facts.length} facts for book ${bookId}`);
  }
}
