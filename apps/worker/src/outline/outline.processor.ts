import type Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { aiUsage, bookOutlines, books, profiles, storyFacts, type Db } from '@storvify/db';
import { getPrompt, getTemplate } from '@storvify/prompts';
import {
  DraftOutlineJobSchema,
  OutlineStyleSchema,
  QUEUES,
  unplacedFacts,
  type OutlineProposal,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { claude, claudeCost, CLAUDE_MODEL } from '../ai/claude';
import { DB } from '../db/db.module';

const OutputSchema = z.object({
  proposals: z.array(
    z.object({
      style: OutlineStyleSchema,
      title: z.string(),
      description: z.string(),
      chapters: z.array(
        z.object({
          title: z.string(),
          summary: z.string(),
          // Fakta-mærker fra prompten, fx "F3".
          facts: z.array(z.string()),
        }),
      ),
    }),
  ),
});
type Output = z.infer<typeof OutputSchema>;

/**
 * Foreslår 2-3 dispositioner ud fra den godkendte story bible
 * (docs/BOOK_PIPELINE.md, fase 3). Koden tjekker, at hver begivenhed og hvert
 * citat har et kapitel i hvert forslag; mangler nogen, bedes Opus én gang om
 * at placere dem. Kører jobbet igen, erstattes forslagene.
 */
@Processor(QUEUES.outline)
export class OutlineProcessor extends WorkerHost {
  private readonly logger = new Logger(OutlineProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = DraftOutlineJobSchema.parse(job.data);
    try {
      await this.draft(bookId);
    } catch (err) {
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.db
          .update(bookOutlines)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(bookOutlines.bookId, bookId));
      }
      throw err;
    }
  }

  private async draft(bookId: string): Promise<void> {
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

    const facts = await this.db
      .select({
        id: storyFacts.id,
        kind: storyFacts.kind,
        value: storyFacts.value,
        detail: storyFacts.detail,
      })
      .from(storyFacts)
      .where(eq(storyFacts.bookId, bookId))
      .orderBy(asc(storyFacts.createdAt));
    const labelled = facts.map((fact, i) => ({ ...fact, label: `F${i + 1}` }));
    const byLabel = new Map(labelled.map((fact) => [fact.label, fact]));

    const frame = getTemplate(book.template, book.templateVersion)
      .chapters.map((chapter) => `- ${chapter.title[book.language]}`)
      .join('\n');
    const prompt = getPrompt('outline', book.language);
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      {
        role: 'user',
        content: prompt.render({
          narrator: book.narrator ?? '',
          frame,
          facts: labelled
            .map((f) => `[${f.label}] (${f.kind}) ${f.value}${f.detail ? `: ${f.detail}` : ''}`)
            .join('\n'),
        }),
      },
    ];

    const toProposals = (output: Output): OutlineProposal[] =>
      output.proposals.map((proposal) => ({
        style: proposal.style,
        title: proposal.title,
        description: proposal.description,
        chapters: proposal.chapters.map((chapter) => ({
          title: chapter.title,
          summary: chapter.summary,
          // Et mærke, der ikke findes, kan ikke spores og falder fra.
          factIds: chapter.facts.flatMap((label) => byLabel.get(label)?.id ?? []),
        })),
      }));
    const missing = (proposals: OutlineProposal[]) =>
      proposals.flatMap((proposal, i) =>
        unplacedFacts(proposal, labelled).map((fact) => `${i + 1}: ${fact.label}`),
      );

    let proposals: OutlineProposal[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await claude.beta.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'high', format: betaZodOutputFormat(OutputSchema) },
        system: prompt.system,
        messages,
      });
      if (response.stop_reason === 'refusal') throw new Error('The model refused the facts');
      if (response.stop_reason === 'max_tokens')
        throw new Error('The outline did not fit max_tokens');
      if (!response.parsed_output) throw new Error('The model returned no outline');
      await this.db.insert(aiUsage).values({
        bookId,
        step: 'outline',
        model: response.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cost: claudeCost(response.usage),
      });

      proposals = toProposals(response.parsed_output);
      const gaps = missing(proposals);
      if (gaps.length === 0) break;
      // Én gang: bed om at placere det, der mangler (forslag: fakta).
      messages.push(
        { role: 'assistant', content: response.content },
        {
          role: 'user',
          content:
            `Disse fakta mangler et kapitel (forslag: faktum): ${gaps.join(', ')}. ` +
            'Placer dem, og send alle forslag igen.',
        },
      );
    }

    await this.db
      .update(bookOutlines)
      .set({
        status: 'choosing',
        proposals,
        chosen: null,
        error: null,
        promptVersion: `${prompt.id}@${prompt.version}`,
      })
      .where(eq(bookOutlines.bookId, bookId));
    this.logger.log(`Drafted ${proposals.length} outlines for book ${bookId}`);
  }
}
