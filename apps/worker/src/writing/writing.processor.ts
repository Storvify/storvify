import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { aiUsage, bookChapters, bookOutlines, books, bookWritings, type Db } from '@storvify/db';
import { BANNED_PHRASES, getPrompt, renderBookContext, renderBookRules } from '@storvify/prompts';
import {
  BookTemplateIdSchema,
  checkChapter,
  countWords,
  QUEUES,
  TARGET_WORDS,
  WriteBookJobSchema,
  type OutlineProposal,
  type Paragraph,
} from '@storvify/shared';
import type { Job } from 'bullmq';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { loadAnswers, loadBook, loadFacts } from '../ai/book-context';
import { claude, claudeCost, CLAUDE_MODEL } from '../ai/claude';
import { DB } from '../db/db.module';

const BriefSchema = z.object({
  voice: z.string(),
  phrases: z.array(z.string()),
  tone: z.string(),
  chapters: z.array(z.object({ role: z.string(), words: z.number().int() })),
});
type Brief = z.infer<typeof BriefSchema>;

const ChapterSchema = z.object({
  paragraphs: z.array(
    z.object({
      text: z.string(),
      // Fakta-mærker, fx "F3". Tom for en overgang.
      facts: z.array(z.string()),
    }),
  ),
});

/**
 * Skriver bogen (docs/BOOK_PIPELINE.md, fase 4): først en skrivebrief, så
 * kapitlerne efter hinanden, så hvert kapitel kender de forrige. Reglerne,
 * fakta og svarene ligger først i hvert kald og caches. Hvert kapitel
 * kodetjekkes (fase 5a), og fundene gemmes til fase 5b-d og kvalitetskøen.
 * Stopper jobbet, fortsætter det næste forsøg fra det første manglende
 * kapitel, og briefen laves ikke igen.
 */
@Processor(QUEUES.writing)
export class WritingProcessor extends WorkerHost {
  private readonly logger = new Logger(WritingProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId } = WriteBookJobSchema.parse(job.data);
    try {
      await this.write(bookId);
    } catch (err) {
      if (job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
        await this.db
          .update(bookWritings)
          .set({ status: 'failed', error: err instanceof Error ? err.message : String(err) })
          .where(eq(bookWritings.bookId, bookId));
      }
      throw err;
    }
  }

  private async write(bookId: string): Promise<void> {
    const book = await loadBook(this.db, bookId);
    const [outline] = await this.db
      .select({ proposals: bookOutlines.proposals, chosen: bookOutlines.chosen })
      .from(bookOutlines)
      .where(eq(bookOutlines.bookId, bookId));
    const [writing] = await this.db
      .select({ brief: bookWritings.brief })
      .from(bookWritings)
      .where(eq(bookWritings.bookId, bookId));
    const proposal = outline?.chosen != null ? outline.proposals[outline.chosen] : undefined;
    if (!book || !proposal || !writing) return;

    const template = BookTemplateIdSchema.parse(book.template);
    const answers = await loadAnswers(this.db, book, bookId);
    const facts = await loadFacts(this.db, bookId);
    // Bogens kontekst er den samme i alle kald og caches derfor.
    const context = renderBookContext(book.language, {
      narrator: book.narrator,
      rules: renderBookRules(template, book.language),
      facts: facts.text,
      answers: answers.text,
    });

    const brief =
      BriefSchema.nullable().parse(writing.brief) ??
      (await this.brief(bookId, book.language, context, proposal, TARGET_WORDS[template]));

    const done = await this.db
      .select({
        index: bookChapters.index,
        title: bookChapters.title,
        content: bookChapters.content,
      })
      .from(bookChapters)
      .where(eq(bookChapters.bookId, bookId))
      .orderBy(asc(bookChapters.index));

    const prompt = getPrompt('chapter-writer', book.language, 2);
    for (const [index, chapter] of proposal.chapters.entries()) {
      if (done.some((c) => c.index === index)) continue;
      const plan = brief.chapters[index];
      const words = plan?.words ?? Math.round(TARGET_WORDS[template] / proposal.chapters.length);
      const factLabels = chapter.factIds.flatMap((id) => facts.byId.get(id)?.label ?? []);

      const response = await claude.beta.messages.parse({
        model: CLAUDE_MODEL,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'high', format: betaZodOutputFormat(ChapterSchema) },
        system: prompt.system,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: context, cache_control: { type: 'ephemeral' } },
              {
                type: 'text',
                text: prompt.render({
                  brief: JSON.stringify({
                    voice: brief.voice,
                    phrases: brief.phrases,
                    tone: brief.tone,
                  }),
                  previous: done
                    .map((c) => `## ${c.title}\n\n${c.content.map((p) => p.text).join('\n\n')}`)
                    .join('\n\n'),
                  title: chapter.title,
                  summary: chapter.summary,
                  role: plan?.role ?? '',
                  facts: factLabels.join(', '),
                  words: String(words),
                }),
              },
            ],
          },
        ],
      });
      if (response.stop_reason === 'refusal') throw new Error(`Chapter ${index} was refused`);
      if (response.stop_reason === 'max_tokens') throw new Error(`Chapter ${index} hit max_tokens`);
      if (!response.parsed_output) throw new Error(`Chapter ${index} came back empty`);
      await this.logUsage(bookId, 'chapter', response);

      const paragraphs: Paragraph[] = response.parsed_output.paragraphs.map((p, i) => ({
        id: `c${index + 1}p${i + 1}`,
        text: p.text,
        factIds: p.facts.flatMap((label) => facts.byLabel.get(label)?.id ?? []),
      }));
      const chapterFacts = chapter.factIds.flatMap((id) => facts.byId.get(id) ?? []);
      const sources = answers.answers
        .filter((a) => chapterFacts.some((f) => f.sourceMessageIds.includes(a.id)))
        .map((a) => a.content);
      const issues = checkChapter({
        paragraphs,
        targetWords: words,
        knownText: `${book.narrator}\n${facts.text}\n${answers.text}`,
        sources: sources.length > 0 ? sources : answers.answers.map((a) => a.content),
        requiredFactIds: chapterFacts
          .filter((f) => f.kind === 'event' || f.kind === 'quote')
          .map((f) => f.id),
        banned: BANNED_PHRASES[book.language],
      });

      await this.db.insert(bookChapters).values({
        bookId,
        index,
        title: chapter.title,
        content: paragraphs,
        issues,
        wordCount: paragraphs.reduce((sum, p) => sum + countWords(p.text), 0),
        promptVersion: `${prompt.id}@${prompt.version}`,
      });
      done.push({ index, title: chapter.title, content: paragraphs });
      this.logger.log(`Wrote chapter ${index + 1} of book ${bookId} (${issues.length} issues)`);
    }

    await this.db
      .update(bookWritings)
      .set({ status: 'written', error: null })
      .where(eq(bookWritings.bookId, bookId));
    await this.db
      .update(books)
      .set({ promptVersion: `${prompt.id}@${prompt.version}` })
      .where(eq(books.id, bookId));
  }

  // Briefen gemmes, så et nyt forsøg ikke laver den igen.
  private async brief(
    bookId: string,
    locale: 'da' | 'en',
    context: string,
    proposal: OutlineProposal,
    targetWords: number,
  ): Promise<Brief> {
    const prompt = getPrompt('book-brief', locale);
    const response = await claude.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high', format: betaZodOutputFormat(BriefSchema) },
      system: prompt.system,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: context, cache_control: { type: 'ephemeral' } },
            {
              type: 'text',
              text: prompt.render({
                targetWords: String(targetWords),
                outline: proposal.chapters
                  .map((c, i) => `${i + 1}. ${c.title}: ${c.summary}`)
                  .join('\n'),
              }),
            },
          ],
        },
      ],
    });
    if (response.stop_reason === 'refusal') throw new Error('The brief was refused');
    if (!response.parsed_output) throw new Error('The brief came back empty');
    await this.logUsage(bookId, 'book_brief', response);
    await this.db
      .update(bookWritings)
      .set({ brief: response.parsed_output })
      .where(eq(bookWritings.bookId, bookId));
    return response.parsed_output;
  }

  private async logUsage(
    bookId: string,
    step: string,
    response: { model: string; usage: Parameters<typeof claudeCost>[0] },
  ) {
    await this.db.insert(aiUsage).values({
      bookId,
      step,
      model: response.model,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      cost: claudeCost(response.usage),
    });
  }
}
