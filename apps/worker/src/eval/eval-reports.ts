import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createDb,
  followUpReports,
  loadFollowUpThresholds,
  topicFollowUps,
  type Db,
} from '@storvify/db';
import { passesFollowUpCheck, type FollowUpThresholds } from '@storvify/shared';
import { and, eq, inArray, isNotNull, notExists } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { checkFollowUps } from '../ai/jev';
import { jevAnswers, type AiHooks } from '../ai/steps';

/**
 * Meldinger fra "Passer ikke?", som staff har vurderet i admin, som testsager
 * for Jevs grænser (M9, #105). Læser direkte fra databasen og skriver kun
 * spørgsmålene og tallene til eval-output/ (gitignored), aldrig svarene.
 *
 *   pnpm -F @storvify/worker eval:reports
 *
 * - Meldinger uden Jevs tal (fra før #102) tjekkes af Jev igen mod bogens svar,
 *   som i drift (jevAnswers).
 * - Rimelige meldinger skal sorteres fra; ikke rimelige og viste spørgsmål
 *   uden melding er gode spørgsmål, som en grænse ikke bør ramme.
 * - For en række grænser for `assumes` (de to andre som nu) vises, hvor mange
 *   rimelige meldinger der fanges, og hvor mange gode spørgsmål det koster.
 *   En ny grænse sættes i admin under "Guardrails" (#104).
 */

const MAX_USD = 1;
const ASSUMES = [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];

type Scored = { text: string; told: number; assumes: number; hard: number };

async function main() {
  const db = createDb(process.env.DATABASE_URL!);
  let spent = 0;
  const hooks: AiHooks = {
    async before() {
      if (spent >= MAX_USD) throw new Error(`Stopped at the eval budget ($${spent.toFixed(2)})`);
    },
    async after(_step, call) {
      spent += Number(call.cost);
    },
  };
  try {
    const limits = await loadFollowUpThresholds(db);
    const reports = await db
      .select({
        verdict: followUpReports.verdict,
        bookId: topicFollowUps.bookId,
        text: topicFollowUps.text,
        told: topicFollowUps.told,
        assumes: topicFollowUps.assumes,
        hard: topicFollowUps.hard,
      })
      .from(followUpReports)
      .innerJoin(topicFollowUps, eq(topicFollowUps.id, followUpReports.followUpId))
      .where(isNotNull(followUpReports.verdict));

    // Uden tal (fra før #102): Jev tjekker spørgsmålet igen mod bogens svar.
    const scored = await scoreMissing(db, hooks, reports);
    const reasonable = scored.filter((report) => report.verdict === 'reasonable');
    const fine = scored.filter((report) => report.verdict === 'not_reasonable');
    // Viste spørgsmål med tal og uden melding tæller som gode.
    const shown = await db
      .select({
        text: topicFollowUps.text,
        told: topicFollowUps.told,
        assumes: topicFollowUps.assumes,
        hard: topicFollowUps.hard,
      })
      .from(topicFollowUps)
      .where(
        and(
          isNotNull(topicFollowUps.told),
          inArray(topicFollowUps.status, ['open', 'answered', 'replaced']),
          notExists(
            db.select().from(followUpReports).where(eq(followUpReports.followUpId, topicFollowUps.id)),
          ),
        ),
      );
    const good = [...fine, ...(shown as Scored[])];

    const caught = (rows: Scored[], with_: FollowUpThresholds) =>
      rows.filter((row) => !passesFollowUpCheck(row, with_)).length;
    const scores = (row: Scored) =>
      `(fortalt ${row.told.toFixed(2)}, går ud fra ${row.assumes.toFixed(2)}, svær at huske ${row.hard.toFixed(2)})`;

    let out = `# Meldinger som testsager\n\nGældende grænser: fortalt ${limits.told}, går ud fra ${limits.assumes}, svær at huske ${limits.hard}\n`;
    out += `\n## Rimelige meldinger (skal sorteres fra): ${caught(reasonable, limits)} af ${reasonable.length} fanges nu\n\n`;
    out += reasonable.map((row) => `- ${passesFollowUpCheck(row, limits) ? '❌ slap igennem' : '✅ fanget'}: ${row.text} ${scores(row)}`).join('\n') || '- Ingen endnu';
    out += `\n\n## Ikke rimelige meldinger (gode spørgsmål): ${caught(fine, limits)} af ${fine.length} ville blive sorteret fra\n\n`;
    out += fine.map((row) => `- ${passesFollowUpCheck(row, limits) ? 'vist' : 'ville falde fra'}: ${row.text} ${scores(row)}`).join('\n') || '- Ingen endnu';
    out += `\n\n## Andre grænser for "går ud fra"\n\nGode spørgsmål: ${good.length} (ikke rimelige meldinger og viste spørgsmål uden melding).\n\n`;
    out += '| Går ud fra | Rimelige fanget | Gode sorteret fra |\n| --- | --- | --- |\n';
    for (const assumes of ASSUMES) {
      const with_ = { ...limits, assumes };
      const mark = assumes === limits.assumes ? ' (nu)' : '';
      out += `| ${assumes}${mark} | ${caught(reasonable, with_)} af ${reasonable.length} | ${caught(good, with_)} af ${good.length} |\n`;
    }
    out += `\nPris (Jev for meldinger uden tal): $${spent.toFixed(4)}\n`;

    const dir = join(process.cwd(), 'eval-output');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'reports.md');
    writeFileSync(file, out);
    console.log(`${reasonable.length} rimelige og ${fine.length} ikke rimelige meldinger. Skrevet til ${file}`);
  } finally {
    await db.$client.end();
  }
}

// Meldinger uden tal får dem fra Jev, ét kald pr. bog med hele bogens svar.
async function scoreMissing<T extends { bookId: string; text: string; told: number | null; assumes: number | null; hard: number | null }>(
  db: Db,
  hooks: AiHooks,
  reports: T[],
): Promise<(T & Scored)[]> {
  const done = reports.filter((report): report is T & Scored => report.told !== null);
  const missing = reports.filter((report) => report.told === null);
  for (const bookId of new Set(missing.map((report) => report.bookId))) {
    const book = await loadBook(db, bookId);
    if (!book) continue;
    const answers = await loadAnswers(db, book, bookId);
    const questions = missing.filter((report) => report.bookId === bookId);
    const checks = await checkFollowUps(hooks, {
      narrator: book.narrator,
      answers: jevAnswers(answers),
      questions: questions.map((report) => report.text),
    });
    questions.forEach((report, i) => done.push({ ...report, ...checks[i]! }));
  }
  return done;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
