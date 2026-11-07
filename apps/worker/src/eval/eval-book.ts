import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BANNED_PHRASES, getTemplate } from '@storvify/prompts';
import { BookTemplateIdSchema, LocaleSchema, TARGET_WORDS, type Paragraph } from '@storvify/shared';
import { z } from 'zod';
import { claudeCost } from '../ai/claude';
import {
  bookContext,
  draftOutline,
  extractFacts,
  writeBrief,
  writeChapter,
  type AiHooks,
  type Answer,
  type LabelledFact,
} from '../ai/steps';

/**
 * Kører bogpipelinen (fakta, disposition, skrivebrief, kapitler og kodetjek)
 * på et interview fra en fil, mod den rigtige API, uden database og kø.
 * Samme funktioner som workeren (ai/steps.ts). Skriver bogen, fundene og
 * prisen til eval-output/ (docs/BOOK_PIPELINE.md, "Næste skridt").
 *
 *   pnpm -F @storvify/worker eval:book [interview.json] [forslag-nr]
 *
 * Standard er det opdigtede interview i src/eval/interview-da.json og
 * dispositionens første forslag. Stopper, hvis prisen når loftet.
 */

const MAX_USD = 10;

const InterviewSchema = z.object({
  narrator: z.string(),
  template: BookTemplateIdSchema,
  locale: LocaleSchema,
  answers: z.array(z.object({ topicKey: z.string().nullable().optional(), content: z.string() })),
});

async function main() {
  const file = process.argv[2] ?? join(__dirname, 'interview-da.json');
  const choice = Number(process.argv[3] ?? 0);
  const interview = InterviewSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const template = getTemplate(interview.template, 1);
  const titles = new Map(template.chapters.map((c) => [c.key, c.title[interview.locale]]));

  const calls: { step: string; model: string; cost: number }[] = [];
  const spent = () => calls.reduce((sum, c) => sum + c.cost, 0);
  const hooks: AiHooks = {
    async before() {
      if (spent() >= MAX_USD)
        throw new Error(`Stopped at the eval budget ($${spent().toFixed(2)})`);
    },
    async after(step, response) {
      const cost = Number(claudeCost(response.usage));
      calls.push({ step, model: response.model, cost });
      console.log(`${step}: $${cost.toFixed(3)} (i alt $${spent().toFixed(3)})`);
    },
  };

  const answers: Answer[] = interview.answers.map((a, i) => ({
    id: randomUUID(),
    label: `S${i + 1}`,
    topic: a.topicKey ? (titles.get(a.topicKey) ?? null) : null,
    content: a.content,
  }));

  console.log('Fakta …');
  const extracted = await extractFacts(hooks, {
    locale: interview.locale,
    narrator: interview.narrator,
    answers,
  });
  const facts: LabelledFact[] = extracted.facts.map((f, i) => ({
    id: randomUUID(),
    label: `F${i + 1}`,
    kind: f.kind,
    value: f.value,
    detail: f.detail,
    sourceMessageIds: f.sourceMessageIds,
  }));

  console.log('Disposition …');
  const { proposals } = await draftOutline(hooks, {
    locale: interview.locale,
    narrator: interview.narrator,
    frame: template.chapters.map((c) => c.title[interview.locale]),
    facts,
  });
  const proposal = proposals[choice];
  if (!proposal) throw new Error(`No proposal ${choice}; there are ${proposals.length}`);

  console.log('Skrivebrief …');
  const context = bookContext({
    locale: interview.locale,
    template: interview.template,
    narrator: interview.narrator,
    facts,
    answers,
  });
  const targetWords = TARGET_WORDS[interview.template];
  const brief = await writeBrief(hooks, {
    locale: interview.locale,
    context,
    proposal,
    targetWords,
  });

  const chapters: {
    title: string;
    content: Paragraph[];
    issues: unknown[];
    words: number;
    target: number;
  }[] = [];
  for (const [index, chapter] of proposal.chapters.entries()) {
    console.log(`Kapitel ${index + 1} af ${proposal.chapters.length} …`);
    const words =
      brief.chapters[index]?.words ?? Math.round(targetWords / proposal.chapters.length);
    const written = await writeChapter(hooks, {
      locale: interview.locale,
      context,
      narrator: interview.narrator,
      brief,
      index,
      chapter,
      words,
      previous: chapters,
      facts,
      answers,
      banned: BANNED_PHRASES[interview.locale],
    });
    chapters.push({
      title: chapter.title,
      content: written.paragraphs,
      issues: written.issues,
      words: written.wordCount,
      target: words,
    });
  }

  const label = new Map(facts.map((f) => [f.id, f.label]));
  const report = [
    `# ${interview.narrator}: ${proposal.title}`,
    '',
    `Pris: $${spent().toFixed(3)} i ${calls.length} kald. Ord: ${chapters.reduce((s, c) => s + c.words, 0)} af ${targetWords}.`,
    '',
    ...chapters.flatMap((c) => [
      `## ${c.title}`,
      '',
      `_${c.words} ord (mål ${c.target}). Fund: ${JSON.stringify(c.issues)}_`,
      '',
      ...c.content.map(
        (p) => `${p.text} _[${p.factIds.map((id) => label.get(id)).join(', ') || 'overgang'}]_\n`,
      ),
    ]),
    '## Fakta',
    '',
    ...facts.map(
      (f, i) =>
        `- ${f.label} (${f.kind}) ${f.value}${f.detail ? `: ${f.detail}` : ''}${extracted.facts[i]!.supported ? '' : ' **[citat ikke fundet]**'}`,
    ),
    '',
    '## Dispositioner',
    '',
    ...proposals.flatMap((p, i) => [
      `### ${i === choice ? '(valgt) ' : ''}${p.style}: ${p.title}`,
      '',
      p.description,
      '',
      ...p.chapters.map((c) => `1. ${c.title}: ${c.summary}`),
      '',
    ]),
    '## Skrivebrief',
    '',
    '```json',
    JSON.stringify(brief, null, 2),
    '```',
    '',
    '## Kald',
    '',
    ...calls.map((c) => `- ${c.step} (${c.model}): $${c.cost.toFixed(4)}`),
  ].join('\n');

  const dir = join(process.cwd(), 'eval-output');
  mkdirSync(dir, { recursive: true });
  const out = join(
    dir,
    `${new Date().toISOString().replace(/[:.]/g, '-')}-${interview.template}.md`,
  );
  writeFileSync(out, report);
  console.log(`\nBogen er skrevet til ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
