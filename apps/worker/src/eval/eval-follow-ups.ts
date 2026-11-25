import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getTemplate } from '@storvify/prompts';
import { BookTemplateIdSchema, LocaleSchema, passesFollowUpCheck } from '@storvify/shared';
import { z } from 'zod';
import { followUpQuestions, type AiHooks, type Answer } from '../ai/steps';

/**
 * Laver opfølgende spørgsmål til hvert emne i et interview fra en fil, mod
 * den rigtige API, uden database og kø. Samme funktion som workeren
 * (ai/steps.ts). Skriver spørgsmålene og prisen til eval-output/, så vi kan
 * læse dem, før brugerne ser dem (docs/BOOK_PIPELINE.md, "Svarene").
 *
 *   pnpm -F @storvify/worker eval:follow-ups [interview.json]
 *
 * Standard er det opdigtede interview i src/eval/interview-da.json.
 */

const MAX_USD = 1;

const InterviewSchema = z.object({
  narrator: z.string(),
  template: BookTemplateIdSchema,
  locale: LocaleSchema,
  answers: z.array(z.object({ topicKey: z.string().nullable().optional(), content: z.string() })),
});

async function main() {
  const file = process.argv[2] ?? join(__dirname, 'interview-da.json');
  const interview = InterviewSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  const template = getTemplate(interview.template, 1);
  const titles = new Map(template.chapters.map((c) => [c.key, c.title[interview.locale]]));

  let spent = 0;
  const hooks: AiHooks = {
    async before() {
      if (spent >= MAX_USD) throw new Error(`Stopped at the eval budget ($${spent.toFixed(2)})`);
    },
    async after(step, call) {
      spent += Number(call.cost);
      console.log(`${step}: $${Number(call.cost).toFixed(4)} (i alt $${spent.toFixed(4)})`);
    },
  };

  const answers: Answer[] = interview.answers.map((a, i) => ({
    id: randomUUID(),
    label: `S${i + 1}`,
    topic: a.topicKey ? (titles.get(a.topicKey) ?? null) : null,
    question: null,
    content: a.content,
  }));
  // Emnerne med svar, i skabelonens rækkefølge.
  const told = [...titles.values()].filter((title) => answers.some((a) => a.topic === title));

  let report = `# Opfølgende spørgsmål\n\nInterview: ${file}\n`;
  for (const topic of told) {
    const { checked, promptVersion } = await followUpQuestions(hooks, {
      locale: interview.locale,
      narrator: interview.narrator,
      topic,
      otherTopics: told.filter((title) => title !== topic),
      answers,
      asked: [],
    });
    report += `\n## ${topic} (${promptVersion})\n\n`;
    // Alle Haikus spørgsmål med Jevs tre sandsynligheder; de frasorterede er streget ud.
    report +=
      checked
        .map((q) => {
          const line = `**${q.kind}:** ${q.text}`;
          const jev = `(fortalt ${q.told.toFixed(2)}, går ud fra ${q.assumes.toFixed(2)}, svær at huske ${q.hard.toFixed(2)})`;
          // Ledetrådene står under spørgsmålet, som i interviewet.
          const prompts = q.prompts.map((p) => `\n  - ${p}`).join('');
          return (passesFollowUpCheck(q) ? `- ${line} ${jev}` : `- ~~${line}~~ ${jev}`) + prompts;
        })
        .join('\n') + '\n';
  }
  report += `\nPris i alt: $${spent.toFixed(4)}\n`;

  const dir = join(process.cwd(), 'eval-output');
  mkdirSync(dir, { recursive: true });
  const out = join(dir, 'follow-ups.md');
  writeFileSync(out, report);
  console.log(`Skrevet til ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
