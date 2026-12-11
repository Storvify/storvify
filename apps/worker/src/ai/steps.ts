import type Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import {
  getPrompt,
  outlinePlaceFactsV1,
  promptTag,
  renderBookContext,
  renderBookRules,
} from '@storvify/prompts';
import {
  checkChapter,
  countWords,
  enoughToDeepen,
  FactKindSchema,
  isCheckedKind,
  largestGaps,
  OutlineStyleSchema,
  quoteInSource,
  unplacedFacts,
  type AiStep,
  type BookTemplateId,
  type ChapterIssue,
  type FactKind,
  type FollowUpKind,
  type Locale,
  type OutlineProposal,
  type Paragraph,
} from '@storvify/shared';
import { z } from 'zod';
import { claude, CLAUDE_MODEL, claudeCost, HAIKU_MODEL } from './claude';
import {
  checkClaims,
  checkDoubts,
  checkFollowUps,
  hasEpisode,
  NO_CONFLICT,
  SUPPORTED,
} from './jev';

/**
 * Bogpipelinens AI-trin uden database og kø (docs/BOOK_PIPELINE.md). Workeren
 * og eval-scriptet bruger de samme funktioner, så det, vi måler, er det, der
 * kører. Svarene mærkes [S1] … og fakta [F1] …, så modellen henviser til korte
 * mærker, og koden slår dem op igen.
 */

/**
 * Bogens svar, som Jev får dem til tjekket af opfølgende spørgsmål. Med
 * spørgsmålet, svaret blev givet til: et kort svar siger ellers ikke, hvad
 * der allerede er fortalt. Bruges også af evalen af meldinger (#105), så den
 * tjekker som i drift.
 */
export function jevAnswers(answers: Answer[]): { label: string; text: string }[] {
  return answers.map((a) => ({
    label: a.label,
    text: a.question ? `Spørgsmål: ${a.question}\nSvar: ${a.content}` : a.content,
  }));
}

export interface Answer {
  id: string;
  label: string;
  // Emnets titel i en guidet bog, null for et minde.
  topic: string | null;
  // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
  // hovedspørgsmål og for minder.
  question: string | null;
  content: string;
}

export interface LabelledFact {
  id: string;
  label: string;
  kind: FactKind;
  value: string;
  detail: string | null;
  sourceMessageIds: string[];
}

/** Ét AI-kald, som ai_usage gemmer det. cost er i USD. */
export interface AiCall {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: string;
}

/** Før hvert kald (loftet pr. bog) og efter (pris). */
export interface AiHooks {
  before(): Promise<void>;
  after(step: AiStep, call: AiCall): Promise<void>;
}

// Fortællerens egne ord, og kun dem. Det er det, bogen skrives ud fra og
// tjekkes mod.
export function renderAnswers(answers: Answer[]): string {
  return answers
    .map((a) => `[${a.label}]${a.topic ? ` (${a.topic})` : ''}\n${a.content}`)
    .join('\n\n');
}

// Svarene med det opfølgende spørgsmål, hvert blev givet til, på linjen under
// mærket med en pil foran. Et kort svar ("Det var min bror Poul") giver kun
// mening sammen med spørgsmålet. Kun til story bible og til nye spørgsmål:
// spørgsmålet er skrevet af AI'en, og i eval (15. nov. 2026) tog skrivebriefen
// en forkert forudsætning i et spørgsmål med, som om fortælleren havde sagt
// den. Bogen skrives derfor ud fra de godkendte fakta og svarene alene.
export function renderAnswersWithQuestions(answers: Answer[]): string {
  return answers
    .map(
      (a) =>
        `[${a.label}]${a.topic ? ` (${a.topic})` : ''}\n` +
        `${a.question ? `↳ "${a.question}"\n` : ''}${a.content}`,
    )
    .join('\n\n');
}


export function renderFacts(facts: LabelledFact[]): string {
  return facts
    .map((f) => `[${f.label}] (${f.kind}) ${f.value}${f.detail ? `: ${f.detail}` : ''}`)
    .join('\n');
}

// Ét kald med struktureret svar. Afviser Opus, kører API'et det samme kald
// på en anden model (server-side fallback). Haiku har ingen fallback og kører
// med lav effort. Kaldet streames, fordi SDK'et afviser ikke-streamede kald,
// der kan tage over 10 minutter.
export async function parse<T extends z.ZodType>(
  hooks: AiHooks,
  step: AiStep,
  schema: T,
  params: {
    system: string;
    messages: Anthropic.Beta.BetaMessageParam[];
    maxTokens?: number;
    haiku?: boolean;
    // Haiku kører ellers med lav indsats. Sættes op, når den skal holde mange
    // regler på én gang.
    effort?: 'low' | 'medium';
    // Klienten (nøglen), kaldet går gennem. Udeladt: bøgernes.
    client?: Anthropic;
  },
) {
  await hooks.before();
  const model = params.haiku ? HAIKU_MODEL : CLAUDE_MODEL;
  const response = await (params.client ?? claude).beta.messages
    .stream({
      model,
      max_tokens: params.maxTokens ?? 32000,
      ...(params.haiku
        ? { betas: ['structured-outputs-2025-12-15'] }
        : {
            betas: ['server-side-fallback-2026-07-01', 'structured-outputs-2025-12-15'],
            fallbacks: 'default',
          }),
      output_config: {
        effort: params.haiku ? (params.effort ?? 'low') : 'high',
        format: betaZodOutputFormat(schema),
      },
      system: params.system,
      messages: params.messages,
    })
    .finalMessage();
  await hooks.after(step, {
    // Ved en fallback er det den model, der svarede.
    model: response.model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    cost: claudeCost(response.usage, response.model),
  });
  if (response.stop_reason === 'refusal') throw new Error(`${step}: the model refused`);
  if (response.stop_reason === 'max_tokens') throw new Error(`${step}: hit max_tokens`);
  if (!response.parsed_output) throw new Error(`${step}: empty answer`);
  return { output: response.parsed_output as z.infer<T>, content: response.content };
}

// --- Fase 2: story bible ---------------------------------------------------

const FactsSchema = z.object({
  facts: z.array(
    z.object({
      kind: FactKindSchema,
      value: z.string(),
      detail: z.string(),
      quote: z.string(),
      sources: z.array(z.string()),
      alternatives: z.array(
        z.object({ value: z.string(), quote: z.string(), sources: z.array(z.string()) }),
      ),
      question: z.string(),
    }),
  ),
});

/**
 * Fakta fra svarene. Et faktum uden et svar, der findes, kommer ikke med.
 * Står citatet ikke i et af svarene, eller siger Jev ikke tydeligt ja (over
 * SUPPORTED), er det supported = false. checked er Jevs sandsynlighed pr.
 * faktum, til eval.
 */
export async function extractFacts(
  hooks: AiHooks,
  input: { locale: Locale; narrator: string; answers: Answer[] },
) {
  const prompt = getPrompt('story-bible', input.locale);
  const { output } = await parse(hooks, 'story_bible', FactsSchema, {
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: prompt.render({
          narrator: input.narrator,
          transcript: renderAnswersWithQuestions(input.answers),
        }),
      },
    ],
  });
  const byLabel = new Map(input.answers.map((a) => [a.label, a]));
  const toSources = (labels: string[]) => labels.flatMap((label) => byLabel.get(label) ?? []);
  const found = output.facts.flatMap((fact) => {
    const sources = toSources(fact.sources);
    if (sources.length === 0) return [];
    const detail = fact.detail.trim() || null;
    const alternatives = fact.alternatives
      .map((alt) => ({ ...alt, sources: toSources(alt.sources) }))
      .filter((alt) => alt.sources.length > 0 && alt.value.trim() !== fact.value.trim());
    return { fact, detail, sources, alternatives };
  });
  // Jev tjekker, at faktum står i de svar, det peger på. Det fanger det, som
  // citattjekket ikke kan: to svar blandet sammen eller et opdigtet årstal.
  // Alternativerne tjekkes på samme måde, i samme kald, så en modstrid, Opus
  // har digtet, aldrig når brugeren.
  const claim = (value: string, detail: string | null, sources: Answer[]) => ({
    text: `${value}${detail ? `: ${detail}` : ''}`,
    // Kun selve svaret, ikke spørgsmålet det blev givet til: et faktum, der
    // læner sig på vores spørgsmål, skal fortælleren selv se og godkende.
    sources: sources.map((s) => ({ label: s.label, text: s.content })),
  });
  const altClaims = found.flatMap(({ detail, alternatives }, i) =>
    alternatives.map((alt, j) => ({ i, j, claim: claim(alt.value, detail, alt.sources) })),
  );
  const scores = await checkClaims(hooks, {
    narrator: input.narrator,
    claims: [
      ...found.map(({ fact, detail, sources }) => claim(fact.value, detail, sources)),
      ...altClaims.map((a) => a.claim),
    ],
  });
  const checked = scores.slice(0, found.length);
  const altOk = new Set(
    altClaims
      .filter((a, k) => scores[found.length + k]! > SUPPORTED)
      .filter((a) => {
        const alt = found[a.i]!.alternatives[a.j]!;
        return alt.sources.some((s) => quoteInSource(alt.quote, s.content));
      })
      .map((a) => `${a.i}:${a.j}`),
  );
  const facts = found.map(({ fact, detail, sources, alternatives }, i) => ({
    kind: fact.kind,
    value: fact.value,
    detail,
    quote: fact.quote,
    sourceMessageIds: sources.map((s) => s.id),
    supported: sources.some((s) => quoteInSource(fact.quote, s.content)) && checked[i]! > SUPPORTED,
    alternatives: alternatives.filter((_, j) => altOk.has(`${i}:${j}`)),
    question: fact.question.trim() || null,
    suggested: null as number | null,
  }));

  // Jev afgør, om alternativerne virkelig modsiger faktum, og giver sit bud
  // på det rigtige svar ud fra resten af bogens fakta. Er svarene tydeligt
  // ikke i modstrid, får brugeren ikke spørgsmålet. Er Jev i tvivl, spørges
  // brugeren (aldrig gæt), og et bud gives kun, når Jev er sikker.
  const withDoubt = facts.flatMap((fact, i) =>
    fact.alternatives.length > 0 && fact.supported && isCheckedKind(fact.kind)
      ? [{ fact, i }]
      : [],
  );
  for (const fact of facts) {
    if (!isCheckedKind(fact.kind)) {
      fact.alternatives = [];
      fact.question = null;
    }
  }
  const known = facts
    .filter(
      (fact) =>
        fact.supported &&
        fact.kind !== 'quote' &&
        !withDoubt.some((doubt) => doubt.fact === fact),
    )
    .map((fact) => `${fact.value}${fact.detail ? `: ${fact.detail}` : ''}`);
  const doubts = await checkDoubts(hooks, {
    narrator: input.narrator,
    known,
    doubts: withDoubt.map(({ fact, i }) => ({
      question: fact.question ?? fact.value,
      options: [fact.value, ...fact.alternatives.map((alt) => alt.value)],
      sources: [found[i]!.sources, ...fact.alternatives.map((alt) => alt.sources)]
        .flat()
        .filter((s, k, all) => all.findIndex((o) => o.id === s.id) === k)
        .map((s) => ({ label: s.label, text: s.content })),
    })),
  });
  withDoubt.forEach(({ fact }, k) => {
    const doubt = doubts[k]!;
    if (doubt.conflict < NO_CONFLICT) {
      fact.alternatives = [];
      fact.question = null;
    } else if (doubt.probability > SUPPORTED) {
      fact.suggested = doubt.best;
    }
  });
  // Et faktum, vi ikke fandt i svarene, får ingen alternativer: brugeren skal
  // først sige, om det passer.
  for (const fact of facts) {
    if (!fact.supported) {
      fact.alternatives = [];
      fact.question = null;
    }
  }

  // Brugeren tjekker kun navne, steder og tidspunkter. En begivenhed eller et
  // citat, vi ikke fandt i svarene, kan ikke tjekkes og kommer ikke med.
  const kept = facts.filter((fact) => fact.supported || isCheckedKind(fact.kind));
  const stored = kept.map((fact) => ({
    ...fact,
    question: fact.alternatives.length > 0 ? fact.question : null,
    alternatives: fact.alternatives.map((alt) => ({
      value: alt.value,
      quote: alt.quote,
      sourceMessageIds: alt.sources.map((s) => s.id),
    })),
  }));
  return { facts: stored, checked, promptVersion: promptTag(prompt) };
}

// --- Fase 1b: luk hullerne i Fortæl frit -----------------------------------

const OverviewSchema = z.object({
  points: z.array(
    z.object({
      kind: z.enum(['period', 'person', 'place']),
      name: z.string(),
      sources: z.array(z.string()),
    }),
  ),
});

const GapQuestionsSchema = z.object({
  questions: z.array(z.object({ point: z.string(), question: z.string() })),
});

/**
 * Spørgsmål til hullerne i minderne. Opus laver en oversigt over perioder,
 * personer og steder, Jev siger ja eller nej til, om hvert punkt har en
 * konkret episode, koden vælger de største huller (largestGaps), og Haiku
 * formulerer ét kort spørgsmål til hvert. Ingen huller giver ingen spørgsmål.
 */
export async function findGaps(
  hooks: AiHooks,
  input: { locale: Locale; narrator: string; answers: Answer[] },
) {
  const overview = getPrompt('memory-overview', input.locale);
  const { output } = await parse(hooks, 'memory_overview', OverviewSchema, {
    system: overview.system,
    messages: [
      {
        role: 'user',
        content: overview.render({
          narrator: input.narrator,
          transcript: renderAnswers(input.answers),
        }),
      },
    ],
  });
  const byLabel = new Map(input.answers.map((a) => [a.label, a]));
  const points = output.points.flatMap((point) => {
    const sources = point.sources.flatMap((label) => byLabel.get(label) ?? []);
    return sources.length === 0 ? [] : { kind: point.kind, name: point.name, sources };
  });
  const probabilities = await hasEpisode(hooks, {
    narrator: input.narrator,
    points: points.map((point) => ({
      name: point.name,
      sources: point.sources.map((s) => ({ label: s.label, text: s.content })),
    })),
  });
  const gaps = largestGaps(
    points.map((point, i) => ({ ...point, probability: probabilities[i]! })),
  ).map((gap, i) => ({ ...gap, label: `G${i + 1}` }));

  const prompt = getPrompt('gap-questions', input.locale);
  const promptVersion = `${promptTag(overview)},${promptTag(prompt)}`;
  if (gaps.length === 0) return { questions: [], points, probabilities, promptVersion };

  const { output: asked } = await parse(hooks, 'gap_questions', GapQuestionsSchema, {
    haiku: true,
    maxTokens: 2000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: prompt.render({
          narrator: input.narrator,
          gaps: gaps.map((gap) => `[${gap.label}] (${gap.kind}) ${gap.name}`).join('\n'),
        }),
      },
    ],
  });
  // Ét spørgsmål pr. hul, i hullernes rækkefølge. Et spørgsmål til et punkt,
  // der ikke findes, kommer ikke med.
  const questions = gaps.flatMap((gap) => {
    const found = asked.questions.find((q) => q.point.replace(/[[\]]/g, '') === gap.label);
    const text = found?.question.trim();
    return text ? [text] : [];
  });
  return { questions, points, probabilities, promptVersion };
}

// --- Fase 1: opfølgende spørgsmål ------------------------------------------

// Uden grænse på antallet: structured output tager ikke imod den. Koden
// tager de første af hver slags (FOLLOW_UPS_PER_KIND).
// Fra v4 har hvert spørgsmål sine ledetråde (prompts) til "Hvis du går i stå".
const FollowUpQuestionSchema = z.object({ question: z.string(), prompts: z.array(z.string()) });
const FollowUpQuestionsSchema = z.object({
  deeper: z.array(FollowUpQuestionSchema),
  newAngles: z.array(FollowUpQuestionSchema),
});

// Højst så mange ledetråde pr. spørgsmål, som under hovedspørgsmålene.
const FOLLOW_UP_PROMPTS = 3;

// Højst så mange af hver slags pr. emne: nok til at bladre til "Andre
// spørgsmål" et par gange, uden at det bliver en lang liste.
const FOLLOW_UPS_PER_KIND = 3;

export interface FollowUpDraft {
  kind: FollowUpKind;
  text: string;
  prompts: string[];
}

const draft = (kind: FollowUpKind, q: z.infer<typeof FollowUpQuestionSchema>): FollowUpDraft => ({
  kind,
  text: q.question.trim(),
  prompts: q.prompts
    .map((p) => p.trim())
    .filter((p) => p !== '')
    .slice(0, FOLLOW_UP_PROMPTS),
});

/**
 * Opfølgende spørgsmål til ét emne i en guidet bog (docs/BOOK_PIPELINE.md,
 * "Svarene"): op til tre, der uddyber noget, der er fortalt under emnet, og
 * op til tre i hver sin nye retning. Haiku får emnets svar for sig og resten af bogen ved
 * siden af, så den kun uddyber emnet og ikke spørger om noget, der er fortalt
 * et andet sted. Jev tjekker hvert spørgsmål bagefter (checkFollowUps), og
 * kun dem, der består, kommer med. Tomme spørgsmål kommer ikke med.
 */
export async function followUpQuestions(
  hooks: AiHooks,
  input: {
    locale: Locale;
    narrator: string;
    // Emnets titel, som den står ved svarene.
    topic: string;
    otherTopics: string[];
    answers: Answer[];
    // Spørgsmål, der er stillet til emnet før, så de ikke gentages.
    asked: string[];
  },
): Promise<{
  // Alle Haikus spørgsmål med Jevs sandsynligheder. passesFollowUpCheck
  // afgør, hvilke der vises; alle gemmes (M9, #102).
  checked: (FollowUpDraft & { told: number; assumes: number; hard: number })[];
  promptVersion: string;
}> {
  const prompt = getPrompt('follow-up-questions', input.locale);
  const { output } = await parse(hooks, 'follow_up_questions', FollowUpQuestionsSchema, {
    haiku: true,
    effort: 'medium',
    // Haikus tænkning tæller med i loftet og vokser med bogen. Ved 4000 ramte
    // hvert femte kald loftet midt i svaret (Sentry WORKER-4/5, 26. nov. 2026).
    maxTokens: 16000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: prompt.render({
          narrator: input.narrator,
          topic: input.topic,
          otherTopics: input.otherTopics.join(', ') || '-',
          asked: input.asked.map((question) => `- ${question}`).join('\n') || '-',
          topicAnswers: renderAnswersWithQuestions(
            input.answers.filter((a) => a.topic === input.topic),
          ),
          otherAnswers:
            renderAnswersWithQuestions(input.answers.filter((a) => a.topic !== input.topic)) ||
            '-',
        }),
      },
    ],
  });
  // Er der fortalt for lidt i emnet, stilles der ingen uddybende spørgsmål:
  // de bliver smalle. De smides væk før Jevs tjek og gemmes ikke.
  const deepen = enoughToDeepen(
    input.answers.filter((a) => a.topic === input.topic).map((a) => a.content),
  );
  const drafts: FollowUpDraft[] = [
    ...(deepen ? output.deeper : [])
      .slice(0, FOLLOW_UPS_PER_KIND)
      .map((q) => draft('deeper', q)),
    ...output.newAngles.slice(0, FOLLOW_UPS_PER_KIND).map((q) => draft('new_angle', q)),
  ].filter((question) => question.text !== '');
  // Jev vurderer, om de spørger om noget, der allerede er fortalt, går ud fra
  // noget, der ikke er, eller er svære at huske. Hele bogen er kilden.
  const checks = await checkFollowUps(hooks, {
    narrator: input.narrator,
    answers: jevAnswers(input.answers),
    questions: drafts.map((question) => question.text),
  });
  const checked = drafts.map((question, i) => ({ ...question, ...checks[i]! }));
  return {
    checked,
    promptVersion: promptTag(prompt),
  };
}

// --- Fase 3: disposition ---------------------------------------------------

const OutlineSchema = z.object({
  proposals: z.array(
    z.object({
      style: OutlineStyleSchema,
      title: z.string(),
      description: z.string(),
      chapters: z.array(
        z.object({ title: z.string(), summary: z.string(), facts: z.array(z.string()) }),
      ),
    }),
  ),
});

/**
 * Bogens opbygning: ét forslag, som Opus vælger som det bedste (prompten
 * `outline` v2). Mangler en begivenhed eller et citat et kapitel, bedes
 * modellen én gang om at placere dem.
 */
export async function draftOutline(
  hooks: AiHooks,
  input: { locale: Locale; narrator: string; frame: string[]; facts: LabelledFact[] },
) {
  const prompt = getPrompt('outline', input.locale);
  const byLabel = new Map(input.facts.map((f) => [f.label, f]));
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    {
      role: 'user',
      content: prompt.render({
        narrator: input.narrator,
        frame: input.frame.map((topic) => `- ${topic}`).join('\n'),
        facts: renderFacts(input.facts),
      }),
    },
  ];

  let proposals: OutlineProposal[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const { output, content } = await parse(hooks, 'outline', OutlineSchema, {
      system: prompt.system,
      messages,
    });
    proposals = output.proposals.slice(0, 1).map((proposal) => ({
      style: proposal.style,
      title: proposal.title,
      description: proposal.description,
      chapters: proposal.chapters.map((chapter) => ({
        title: chapter.title,
        summary: chapter.summary,
        factIds: chapter.facts.flatMap((label) => byLabel.get(label)?.id ?? []),
      })),
    }));
    const gaps = proposals.flatMap((proposal, i) =>
      unplacedFacts(proposal, input.facts).map((fact) => `${i + 1}: ${fact.label}`),
    );
    if (gaps.length === 0) break;
    messages.push(
      { role: 'assistant', content },
      { role: 'user', content: outlinePlaceFactsV1[input.locale](gaps.join(', ')) },
    );
  }
  return { proposals, promptVersion: promptTag(prompt) };
}

// --- Fase 4: skrivebrief og kapitler ---------------------------------------

export const BriefSchema = z.object({
  voice: z.string(),
  phrases: z.array(z.string()),
  tone: z.string(),
  chapters: z.array(z.object({ role: z.string(), words: z.number().int() })),
});
export type Brief = z.infer<typeof BriefSchema>;

/** Stemmen, vendingerne og tonen fra briefen, som kapitlets prompts får dem. */
export function briefForPrompt(brief: Brief): string {
  return JSON.stringify({ voice: brief.voice, phrases: brief.phrases, tone: brief.tone });
}

/** Ord til kapitlet: briefens tal, ellers bogens mål delt ligeligt på kapitlerne. */
export function chapterWords(
  brief: Brief,
  index: number,
  targetWords: number,
  chapters: number,
): number {
  return brief.chapters[index]?.words ?? Math.round(targetWords / chapters);
}

const ChapterSchema = z.object({
  paragraphs: z.array(z.object({ text: z.string(), facts: z.array(z.string()) })),
});

/** Bogens kontekst: regler, fakta og svar. Den samme i alle kald, så den caches. */
export function bookContext(input: {
  locale: Locale;
  template: BookTemplateId;
  narrator: string;
  facts: LabelledFact[];
  answers: Answer[];
}): string {
  return renderBookContext(input.locale, {
    narrator: input.narrator,
    rules: renderBookRules(input.template, input.locale),
    facts: renderFacts(input.facts),
    answers: renderAnswers(input.answers),
  });
}

export async function writeBrief(
  hooks: AiHooks,
  input: { locale: Locale; context: string; proposal: OutlineProposal; targetWords: number },
): Promise<Brief> {
  const prompt = getPrompt('book-brief', input.locale);
  const { output } = await parse(hooks, 'book_brief', BriefSchema, {
    system: prompt.system,
    maxTokens: 16000,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              targetWords: String(input.targetWords),
              outline: input.proposal.chapters
                .map((c, i) => `${i + 1}. ${c.title}: ${c.summary}`)
                .join('\n'),
            }),
          },
        ],
      },
    ],
  });
  return output;
}

/**
 * Ét kapitel med de forrige i fuld længde, og kodetjekket af det (fase 5a).
 */
export async function writeChapter(
  hooks: AiHooks,
  input: {
    locale: Locale;
    context: string;
    narrator: string;
    brief: Brief;
    index: number;
    chapter: OutlineProposal['chapters'][number];
    words: number;
    previous: { title: string; content: Paragraph[] }[];
    facts: LabelledFact[];
    answers: Answer[];
    banned: readonly string[];
  },
): Promise<{
  paragraphs: Paragraph[];
  issues: ChapterIssue[];
  wordCount: number;
  promptVersion: string;
}> {
  const prompt = getPrompt('chapter-writer', input.locale, 2);
  const factsById = new Map(input.facts.map((f) => [f.id, f]));
  const factsByLabel = new Map(input.facts.map((f) => [f.label, f]));
  const plan = input.brief.chapters[input.index];

  const { output } = await parse(hooks, 'chapter', ChapterSchema, {
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              brief: briefForPrompt(input.brief),
              previous: input.previous
                .map((c) => `## ${c.title}\n\n${c.content.map((p) => p.text).join('\n\n')}`)
                .join('\n\n'),
              title: input.chapter.title,
              summary: input.chapter.summary,
              role: plan?.role ?? '',
              facts: input.chapter.factIds
                .flatMap((id) => factsById.get(id)?.label ?? [])
                .join(', '),
              words: String(input.words),
            }),
          },
        ],
      },
    ],
  });

  const paragraphs: Paragraph[] = output.paragraphs.map((p, i) => ({
    id: `c${input.index + 1}p${i + 1}`,
    text: p.text,
    factIds: p.facts.flatMap((label) => factsByLabel.get(label)?.id ?? []),
  }));
  return {
    paragraphs,
    issues: chapterCodeCheck(input)(paragraphs),
    wordCount: wordCount(paragraphs),
    promptVersion: promptTag(prompt),
  };
}

export const wordCount = (paragraphs: Paragraph[]) =>
  paragraphs.reduce((sum, p) => sum + countWords(p.text), 0);

/** Kodetjekket (fase 5a) for ét kapitel, så det kan køres igen efter rettelser. */
export function chapterCodeCheck(input: {
  narrator: string;
  chapter: OutlineProposal['chapters'][number];
  words: number;
  facts: LabelledFact[];
  answers: Answer[];
  banned: readonly string[];
}): (paragraphs: Paragraph[]) => ChapterIssue[] {
  const factsById = new Map(input.facts.map((f) => [f.id, f]));
  const chapterFacts = input.chapter.factIds.flatMap((id) => factsById.get(id) ?? []);
  const sources = input.answers.filter((a) =>
    chapterFacts.some((f) => f.sourceMessageIds.includes(a.id)),
  );
  return (paragraphs) =>
    checkChapter({
      paragraphs,
      targetWords: input.words,
      knownText: `${input.narrator}\n${renderFacts(input.facts)}\n${renderAnswers(input.answers)}`,
      sources: (sources.length > 0 ? sources : input.answers).map((a) => a.content),
      requiredFactIds: chapterFacts
        .filter((f) => f.kind === 'event' || f.kind === 'quote')
        .map((f) => f.id),
      banned: input.banned,
    });
}
