import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { noul, TypeSafeClient } from '@typesafe-ai/sdk';
import { z } from 'zod';

/**
 * Dansk-testen af Jev på faktatjek (docs/BOOK_PIPELINE.md, "Før vi bygger på
 * Jev"): hver påstand i testsættet bedømmes mod ét svar fra interviewet, og
 * resultatet sammenlignes med facit. Ét kald pr. svar med alle dets påstande.
 *
 *   pnpm -F @storvify/worker eval:facts [da|en]
 *
 * da/en er sproget i spørgsmålet til Jev. Svar og påstande er altid dansk.
 * Over 0,7 er ja, under 0,3 er nej, og imellem er usikker (BOOK_PIPELINE.md:
 * aldrig gæt).
 */

const YES = 0.7;
const NO = 0.3;

const TestSchema = z.object({
  interview: z.string(),
  claims: z.array(
    z.object({ claim: z.string(), source: z.string(), expected: z.boolean(), kind: z.string() }),
  ),
});
const InterviewSchema = z.object({
  narrator: z.string(),
  answers: z.array(z.object({ content: z.string() })),
});

const QUESTION = {
  da: (claim: string) => ({
    instructions: `Står denne påstand i \`answer.text\`? Svaret er fortalt af \`narrator\` i første person. Påstand: "${claim}"`,
    criteria: {
      true: 'Svaret siger det, påstanden siger, ordret eller med andre ord.',
      false:
        'Svaret siger noget andet (fx et andet årstal, en anden person eller et andet sted), eller det nævner det slet ikke.',
    },
  }),
  en: (claim: string) => ({
    instructions: `Does \`answer.text\` state this claim? The answer is told by \`narrator\` in the first person. The claim and the answer are in Danish. Claim: "${claim}"`,
    criteria: {
      true: 'The answer says what the claim says, word for word or in other words.',
      false:
        'The answer says something different (such as another year, person or place), or does not mention it at all.',
    },
  }),
};

async function main() {
  const lang = z.enum(['da', 'en']).parse(process.argv[2] ?? 'da');
  const test = TestSchema.parse(
    JSON.parse(readFileSync(join(__dirname, 'facts-test-da.json'), 'utf8')),
  );
  const interview = InterviewSchema.parse(
    JSON.parse(readFileSync(join(__dirname, test.interview), 'utf8')),
  );
  const client = new TypeSafeClient({ apiKey: process.env.TYPESAFE_API_KEY_BOOK });

  const results: { claim: (typeof test.claims)[number]; p: number }[] = [];
  let tokens = 0;
  let model = '';
  const sources = [...new Set(test.claims.map((c) => c.source))];
  for (const source of sources) {
    const text = interview.answers[Number(source.slice(1)) - 1]!.content;
    const claims = test.claims.filter((c) => c.source === source);
    const questions = Object.fromEntries(
      claims.map((c, i) => {
        const q = QUESTION[lang](c.claim);
        return [`c${i}`, noul(q.instructions, q.criteria)];
      }),
    );
    const response = await client.systemOne({
      state: { narrator: interview.narrator, answer: { label: source, text } },
      questions,
    });
    model = response.model;
    tokens += response.usage.input_tokens ?? 0;
    claims.forEach((claim, i) => results.push({ claim, p: response.answers[`c${i}`]!.noul }));
    console.log(`${source}: ${claims.length} påstande`);
  }

  const verdict = (p: number) => (p > YES ? true : p < NO ? false : null);
  const right = results.filter((r) => verdict(r.p) === r.claim.expected);
  const unsure = results.filter((r) => verdict(r.p) === null);
  const wrong = results.filter((r) => verdict(r.p) === !r.claim.expected);
  const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(1)} %`;

  console.log(`\nModel ${model}, spørgsmål på ${lang}, ${tokens} input-tokens`);
  console.log(
    `Rigtige ${right.length}/${results.length} (${pct(right.length, results.length)}), ` +
      `usikre ${unsure.length}, forkerte ${wrong.length}`,
  );
  console.log(
    `Ved 0,5 som grænse: ${pct(results.filter((r) => r.p > 0.5 === r.claim.expected).length, results.length)}`,
  );
  console.log('\nPr. slags (rigtige/alle, usikre):');
  for (const kind of [...new Set(results.map((r) => r.claim.kind))]) {
    const of = results.filter((r) => r.claim.kind === kind);
    const ok = of.filter((r) => verdict(r.p) === r.claim.expected).length;
    const u = of.filter((r) => verdict(r.p) === null).length;
    console.log(`  ${kind.padEnd(13)} ${ok}/${of.length}, ${u} usikre`);
  }
  console.log('\nForkerte og usikre:');
  for (const r of [...wrong, ...unsure]) {
    console.log(
      `  ${r.p.toFixed(2)} ${r.claim.expected ? 'sand ' : 'falsk'} ${r.claim.kind.padEnd(13)} ${r.claim.source} ${r.claim.claim}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
