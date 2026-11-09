import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { checkClaims, SUPPORTED } from '../ai/jev';

/**
 * Dansk-testen af Jev på faktatjek (docs/BOOK_PIPELINE.md, "Før vi bygger på
 * Jev"): hver påstand i testsættet bedømmes mod ét svar fra interviewet, og
 * resultatet sammenlignes med facit. Samme funktion som fakta-trinnet i
 * workeren (ai/jev.ts), så det, vi måler, er det, der kører.
 *
 *   pnpm -F @storvify/worker eval:facts
 *
 * Over SUPPORTED (0,7) er ja, under 0,3 er nej, og imellem er usikker. I
 * workeren går både nej og usikker til brugeren.
 */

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

async function main() {
  const test = TestSchema.parse(
    JSON.parse(readFileSync(join(__dirname, 'facts-test-da.json'), 'utf8')),
  );
  const interview = InterviewSchema.parse(
    JSON.parse(readFileSync(join(__dirname, test.interview), 'utf8')),
  );

  let tokens = 0;
  let model = '';
  const checked = await checkClaims(
    {
      async before() {},
      async after(_step, call) {
        tokens += call.inputTokens;
        model = call.model;
      },
    },
    {
      narrator: interview.narrator,
      claims: test.claims.map((c) => ({
        text: c.claim,
        sources: [
          { label: c.source, text: interview.answers[Number(c.source.slice(1)) - 1]!.content },
        ],
      })),
    },
  );
  const results = test.claims.map((claim, i) => ({ claim, p: checked[i]! }));

  const verdict = (p: number) => (p > SUPPORTED ? true : p < NO ? false : null);
  const right = results.filter((r) => verdict(r.p) === r.claim.expected);
  const unsure = results.filter((r) => verdict(r.p) === null);
  const wrong = results.filter((r) => verdict(r.p) === !r.claim.expected);
  const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(1)} %`;

  console.log(`Model ${model}, ${tokens} input-tokens`);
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
