import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UNCLEAR_BELOW } from '@storvify/shared';
import { z } from 'zod';
import { checkReal } from '../ai/jev';

/**
 * Måler volapyk-tjekket (docs/BOOK_PIPELINE.md, "Volapyk-tjek"): Jev bedømmer
 * hvert svar i testsættet, og resultatet sammenlignes med facit. Samme
 * funktion som faktajobbet i workeren (ai/jev.ts), så det, vi måler, er det,
 * der kører.
 *
 *   pnpm -F @storvify/worker eval:unclear
 *
 * Under UNCLEAR_BELOW er svaret uklart. Grænsen skal ligge under det laveste
 * rigtige svar og over den højeste fyldtekst.
 */

const TestSchema = z.object({
  interview: z.string(),
  cases: z.array(z.object({ kind: z.string(), expected: z.boolean(), text: z.string() })),
});
const InterviewSchema = z.object({ answers: z.array(z.object({ content: z.string() })) });

async function main() {
  const test = TestSchema.parse(
    JSON.parse(readFileSync(join(__dirname, 'unclear-test-da.json'), 'utf8')),
  );
  const interview = InterviewSchema.parse(
    JSON.parse(readFileSync(join(__dirname, test.interview), 'utf8')),
  );
  const cases = [
    ...interview.answers.map((a) => ({ kind: 'interview', expected: true, text: a.content })),
    ...test.cases,
  ];

  let tokens = 0;
  let model = '';
  const started = Date.now();
  const real = await checkReal(
    {
      async before() {},
      async after(_step, call) {
        tokens += call.inputTokens;
        model = call.model;
      },
    },
    { answers: cases.map((c) => c.text) },
  );
  const results = cases.map((c, i) => ({ ...c, p: real[i]! }));
  const good = results.filter((r) => r.expected);
  const filler = results.filter((r) => !r.expected);

  console.log(
    `Model ${model}, ${tokens} input-tokens, ${cases.length} svar på ${((Date.now() - started) / 1000).toFixed(1)} sek.`,
  );
  console.log(
    `Laveste rigtige svar ${Math.min(...good.map((r) => r.p)).toFixed(2)}, ` +
      `højeste fyldtekst ${Math.max(...filler.map((r) => r.p)).toFixed(2)}, grænse ${UNCLEAR_BELOW}`,
  );
  console.log(
    `Fyldtekst fanget ${filler.filter((r) => r.p < UNCLEAR_BELOW).length}/${filler.length}, ` +
      `rigtige svar beholdt ${good.filter((r) => r.p >= UNCLEAR_BELOW).length}/${good.length}`,
  );
  console.log('\nAlt uden for interviewet, og interviewets tre laveste:');
  const lowest = results
    .filter((r) => r.kind === 'interview')
    .sort((a, b) => a.p - b.p)
    .slice(0, 3);
  for (const r of [...results.filter((r) => r.kind !== 'interview'), ...lowest]) {
    console.log(
      `  ${r.p.toFixed(2)} ${r.expected ? 'rigtig' : 'fyld  '} ${r.kind.padEnd(11)} ${r.text.slice(0, 70)}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
