import { z } from 'zod';
import { countWords } from './writing';

/**
 * Opfølgende spørgsmål i interviewet (docs/STORY_FLOW.md, "Interviewet"): når
 * et emne har et svar, laver AI'en få spørgsmål til det, så "Fortæl mere"
 * giver noget nyt at svare på. De er et tilbud og spærrer aldrig for bogen.
 */

/** deeper: går et lag dybere i noget, der er fortalt. new_angle: et nyt spor i samme emne. */
export const FollowUpKindSchema = z.enum(['deeper', 'new_angle']);
export type FollowUpKind = z.infer<typeof FollowUpKindSchema>;

/**
 * Så mange ord skal der være fortalt i et emne, før der stilles uddybende
 * spørgsmål. Et kort svar giver smalle spørgsmål om små detaljer; indtil da
 * stilles kun spørgsmål i en ny retning, som ikke kræver, at der er sagt
 * meget. Et første bud (ca. et halvt minuts tale), ikke målt på rigtige
 * interviews (22. nov. 2026).
 */
export const DEEPER_MIN_WORDS = 60;

/** Er der fortalt nok i emnet til at uddybe? `answers` er emnets svar som tekst. */
export function enoughToDeepen(answers: readonly string[]): boolean {
  return answers.reduce((sum, text) => sum + countWords(text), 0) >= DEEPER_MIN_WORDS;
}

/**
 * open: kan vises. answered: et svar peger på det. replaced: nye spørgsmål
 * har afløst det, fordi der er fortalt mere under emnet. dismissed:
 * fortælleren har meldt, at det ikke passer (FollowUpReport), og det vises
 * ikke igen. filtered: Jev sorterede det fra (passesFollowUpCheck); det vises
 * aldrig, men gemmes med Jevs tal, så admin kan se hvad og hvorfor.
 */
export const FollowUpStatusSchema = z.enum(['open', 'answered', 'replaced', 'dismissed', 'filtered']);
export type FollowUpStatus = z.infer<typeof FollowUpStatusSchema>;

/**
 * Hvorfor et opfølgende spørgsmål ikke passer ("Passer ikke?" i interviewet,
 * M9). not_true: det er ikke sket. cant_remember: det kan fortælleren ikke
 * huske. too_personal: for personligt. other: noget andet, gerne med en tekst.
 */
export const FollowUpReportReasonSchema = z.enum(['not_true', 'cant_remember', 'too_personal', 'other']);
export type FollowUpReportReason = z.infer<typeof FollowUpReportReasonSchema>;

/** Fortælleren melder, at et opfølgende spørgsmål ikke passer. */
export const ReportFollowUpSchema = z.object({
  reason: FollowUpReportReasonSchema,
  // Kun til "Andet". Brugerens egne ord (docs/RETENTION.md).
  note: z.string().trim().max(500).optional(),
});
export type ReportFollowUp = z.infer<typeof ReportFollowUpSchema>;

/**
 * Admins vurdering af en melding (M9, #103). reasonable: AI'en tog fejl, og
 * meldingen kan blive en testsag (#105). not_reasonable: spørgsmålet var fint.
 */
export const FollowUpReportVerdictSchema = z.enum(['reasonable', 'not_reasonable']);
export type FollowUpReportVerdict = z.infer<typeof FollowUpReportVerdictSchema>;

/** Et meldt spørgsmål i admins liste. Svarene hentes først, når det åbnes. */
export const AdminFollowUpReportSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  reason: FollowUpReportReasonSchema,
  note: z.string().nullable(),
  verdict: FollowUpReportVerdictSchema.nullable(),
  reviewedAt: z.iso.datetime().nullable(),
  // Emnets titel på bogens sprog.
  topic: z.string(),
  question: z.object({
    id: z.uuid(),
    kind: FollowUpKindSchema,
    text: z.string(),
    promptVersion: z.string().nullable(),
    // Jevs tal. Null for spørgsmål fra før de blev gemt (#102).
    told: z.number().nullable(),
    assumes: z.number().nullable(),
    hard: z.number().nullable(),
  }),
});
export type AdminFollowUpReport = z.infer<typeof AdminFollowUpReportSchema>;

/** Filter i admin: nye (uden vurdering) eller efter vurdering. */
export const AdminFollowUpReportFilterSchema = z.object({
  verdict: z.enum(['new', ...FollowUpReportVerdictSchema.options]).optional(),
  offset: z.coerce.number().int().min(0).default(0),
});
export type AdminFollowUpReportFilter = z.infer<typeof AdminFollowUpReportFilterSchema>;

export const AdminFollowUpReportListSchema = z.object({
  items: z.array(AdminFollowUpReportSchema),
  total: z.number().int(),
});
export type AdminFollowUpReportList = z.infer<typeof AdminFollowUpReportListSchema>;

/**
 * Det, spørgsmålet blev lavet ud fra: fortællerens svar under emnet. Vises
 * kun, når en melding åbnes i admin (docs/RETENTION.md).
 */
export const AdminFollowUpReportAnswersSchema = z.object({ answers: z.array(z.string()) });
export type AdminFollowUpReportAnswers = z.infer<typeof AdminFollowUpReportAnswersSchema>;

export const ReviewFollowUpReportSchema = z.object({ verdict: FollowUpReportVerdictSchema });
export type ReviewFollowUpReport = z.infer<typeof ReviewFollowUpReportSchema>;

/**
 * Overblik pr. promptversion i admin: lavede spørgsmål, hvor mange Jev
 * sorterede fra og på hvilket tal (et spørgsmål kan falde på flere), og hvor
 * mange fortællerne meldte. Spørgsmål fra før tallene blev gemt (#102) tæller
 * med i lavede og meldte, men ikke i frasorterede.
 */
export const AdminFollowUpStatsSchema = z.object({
  versions: z.array(
    z.object({
      promptVersion: z.string(),
      generated: z.number().int(),
      filtered: z.number().int(),
      filteredBy: z.object({ told: z.number().int(), assumes: z.number().int(), hard: z.number().int() }),
      reported: z.number().int(),
    }),
  ),
});
export type AdminFollowUpStats = z.infer<typeof AdminFollowUpStatsSchema>;

/** Et åbent spørgsmål, som appen får det. */
export const TopicFollowUpSchema = z.object({
  id: z.uuid(),
  kind: FollowUpKindSchema,
  text: z.string(),
  // Ledetråde til "Hvis du går i stå", skrevet sammen med spørgsmålet. Tom for
  // spørgsmål fra før v4; så viser appen faste. Default, så en ny app tåler en
  // ældre api.
  prompts: z.array(z.string()).default([]),
});
export type TopicFollowUp = z.infer<typeof TopicFollowUpSchema>;

/**
 * Rækkefølgen i runde 2: emnet med mindst fortalt først. Emner med lige
 * meget beholder bogens rækkefølge (sorteringen er stabil).
 */
export function followUpOrder(topics: readonly { key: string; minutes: number }[]): string[] {
  return [...topics].sort((a, b) => a.minutes - b.minutes).map((topic) => topic.key);
}

/**
 * Jevs grænser for et opfølgende spørgsmål (docs/BOOK_PIPELINE.md, "Svarene").
 * Over TOLD fortæller svarene allerede det, der spørges om. Over ASSUMES går
 * spørgsmålet ud fra noget, der ikke står i svarene. ASSUMES ligger højt,
 * fordi et godt spørgsmål altid spørger efter noget, der ikke er fortalt, så
 * Jev er sjældent helt sikker på et nej. Målt på det opdigtede interview
 * (15. nov. 2026): allerede fortalte lå på 0,71-0,95 og gode på højst 0,52;
 * forkerte forudsætninger på 0,84-0,96 og gode uddybende på højst 0,76. Et
 * første bud, indtil rigtige interviews viser noget andet.
 */
export const FOLLOW_UP_TOLD = 0.6;
export const FOLLOW_UP_ASSUMES = 0.8;

/**
 * Over HARD kræver spørgsmålet små detaljer fra ét bestemt øjeblik ("Hvad
 * kunne du se og høre, da …?"), som de færreste husker. Målt 20. nov. 2026 på
 * et svar om en lade: elleve spørgsmål skrevet til formålet. De fem svære lå
 * på 0,73-0,86 og de seks gode på højst 0,67 ("Er der en gang i laden, du
 * husker særligt godt?"), så afstanden er lille. Et første bud.
 */
export const FOLLOW_UP_HARD = 0.7;

/**
 * Jevs tre grænser. Kodens værdier er standarden; staff kan rette dem i admin
 * (M9, #104), og de seneste gemte gælder (follow_up_thresholds).
 */
export const FollowUpThresholdsSchema = z.object({
  told: z.number().min(0).max(1),
  assumes: z.number().min(0).max(1),
  hard: z.number().min(0).max(1),
});
export type FollowUpThresholds = z.infer<typeof FollowUpThresholdsSchema>;

export const FOLLOW_UP_DEFAULTS: FollowUpThresholds = {
  told: FOLLOW_UP_TOLD,
  assumes: FOLLOW_UP_ASSUMES,
  hard: FOLLOW_UP_HARD,
};

/**
 * Et opfølgende spørgsmål må vises, når Jev hverken mener, at svarene
 * allerede fortæller det, at det går ud fra noget, der ikke er fortalt, eller
 * at det er for svært at huske. Et spørgsmål for lidt koster intet:
 * interviewet har altid hovedspørgsmålet.
 */
export function passesFollowUpCheck(
  check: { told: number; assumes: number; hard: number },
  limits: FollowUpThresholds = FOLLOW_UP_DEFAULTS,
): boolean {
  return check.told <= limits.told && check.assumes <= limits.assumes && check.hard <= limits.hard;
}

/**
 * Et emne har tre trin i interviewet (docs/STORY_FLOW.md, "Tre spørgsmål pr.
 * emne"). I kataloget er de emnets tre hovedspørgsmål, der stilles i
 * rækkefølge. Har emnet færre hovedspørgsmål (bogtyper uden katalog), fylder
 * opfølgende spørgsmål resten. Interviewet bliver på emnet, til de tre er
 * besvaret, og stregerne ved emnet viser, hvor mange der er.
 */
export const TOPIC_QUESTIONS = 3;

/**
 * Så mange minutter skal brugeren fortælle om sin egen periode (OWN_PERIOD),
 * før der kommer opfølgende spørgsmål til den: AI'en skal have noget at
 * spørge ud fra.
 */
export const OWN_PERIOD_MINUTES = 5;

/**
 * Det samme for et åbent emne ("Fortæl om din barndom", "Hele mit liv" fra
 * version 3): så mange minutter fortæller man frit, før de opfølgende
 * spørgsmål kommer.
 */
export const OPEN_TOPIC_MINUTES = 5;

/**
 * Det hovedspørgsmål, et svar er givet til (0 er det første), eller null for
 * et svar på et opfølgende spørgsmål. Et svar uden nummer og uden spørgsmål
 * er fra før emnerne fik tre hovedspørgsmål og hører til det første.
 */
export function mainQuestionOf(answer: { question: string | null; questionIndex?: number | null }): number | null {
  if (answer.questionIndex !== undefined && answer.questionIndex !== null) return answer.questionIndex;
  return answer.question === null ? 0 : null;
}

type CountedAnswer = { text: string | null; question: string | null; questionIndex?: number | null };

/** De hovedspørgsmål, der er svaret på. Et tømt svar tæller ikke; et, der venter på at blive skrevet ned, gør. */
export function answeredMainQuestions(answers: readonly CountedAnswer[]): Set<number> {
  return new Set(
    answers.flatMap((answer) => {
      const main = answer.text === '' ? null : mainQuestionOf(answer);
      return main === null ? [] : [main];
    }),
  );
}

/**
 * Hvor mange af emnets tre trin der er besvaret. `mains` er antallet af
 * hovedspørgsmål i emnet. Hvert spørgsmål tæller én gang, uanset hvor mange
 * svar det har. Opfølgende spørgsmål tæller kun på de trin, emnet ikke har
 * hovedspørgsmål til, så i kataloget er det hovedspørgsmålene, der fylder dem.
 */
export function answeredQuestions(answers: readonly CountedAnswer[], mains: number): number {
  const followUps = new Set(
    answers
      .filter((answer) => answer.text !== '' && mainQuestionOf(answer) === null)
      .map((answer) => answer.question),
  );
  const spare = Math.max(0, TOPIC_QUESTIONS - mains);
  return Math.min(TOPIC_QUESTIONS, answeredMainQuestions(answers).size + Math.min(followUps.size, spare));
}

/** Det første af emnets hovedspørgsmål, der ikke er svaret på, eller undefined, når alle er. */
export function nextMainQuestion(answers: readonly CountedAnswer[], mains: number): number | undefined {
  const answered = answeredMainQuestions(answers);
  return Array.from({ length: mains }, (_, i) => i).find((i) => !answered.has(i));
}

/**
 * Emnets åbne opfølgende spørgsmål i den rækkefølge, de stilles: skiftevis
 * uddybning og nyt spor, så emnet får både dybde og bredde. Køen begynder med
 * en uddybning; er en uddybning allerede besvaret i emnet, men intet nyt spor,
 * begynder den med et nyt spor. Mangler den ene slags, bruges den anden.
 * `answered` er slagsen for de opfølgende spørgsmål, der er svaret på.
 */
export function followUpQueue<T extends { kind: FollowUpKind }>(
  open: readonly T[],
  answered: readonly FollowUpKind[],
): T[] {
  const first: FollowUpKind =
    answered.includes('deeper') && !answered.includes('new_angle') ? 'new_angle' : 'deeper';
  const lead = open.filter((question) => question.kind === first);
  const rest = open.filter((question) => question.kind !== first);
  return Array.from({ length: Math.max(lead.length, rest.length) }).flatMap((_, i) =>
    [lead[i], rest[i]].filter((question) => question !== undefined),
  );
}

/**
 * Guardrails for opfølgende spørgsmål i admin (#104): reglerne i den aktive
 * prompt (kan kun ses; ændres i koden med ny version og eval), Jevs gældende
 * grænser, kodens standard og hver ændring med hvem og hvornår, nyeste først.
 */
export const AdminFollowUpGuardrailsSchema = z.object({
  promptVersion: z.string(),
  rules: z.string(),
  thresholds: FollowUpThresholdsSchema,
  defaults: FollowUpThresholdsSchema,
  history: z.array(
    FollowUpThresholdsSchema.extend({
      changedAt: z.iso.datetime(),
      // Navn eller mail på den fra staff, der ændrede. Null, hvis kontoen er væk.
      changedBy: z.string().nullable(),
    }),
  ),
});
export type AdminFollowUpGuardrails = z.infer<typeof AdminFollowUpGuardrailsSchema>;

/**
 * Hvad nye grænser ville gøre, før de gemmes: blandt spørgsmål med Jevs tal,
 * hvor mange der sorteres fra nu og med de nye, og blandt meldinger, staff har
 * vurderet som rimelige, hvor mange der fanges nu og med de nye.
 */
export const FollowUpThresholdPreviewSchema = z.object({
  scored: z.number().int(),
  filteredNow: z.number().int(),
  filteredWith: z.number().int(),
  reasonable: z.number().int(),
  reasonableCaughtNow: z.number().int(),
  reasonableCaughtWith: z.number().int(),
});
export type FollowUpThresholdPreview = z.infer<typeof FollowUpThresholdPreviewSchema>;
