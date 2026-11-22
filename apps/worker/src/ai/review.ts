import { getPrompt } from '@storvify/prompts';
import {
  stripNotes,
  usableRevisions,
  type ChapterIssue,
  type ChapterRequestAction,
  type Locale,
  type Paragraph,
} from '@storvify/shared';
import { z } from 'zod';
import { checkClaims, SUPPORTED } from './jev';
import {
  parse,
  renderFacts,
  type AiHooks,
  type Answer,
  type Brief,
  type LabelledFact,
} from './steps';

/**
 * Fase 5b-d og 6 (docs/BOOK_PIPELINE.md): faktatjek pr. påstand, dommer,
 * rettelser af de afsnit, der fejler, og helhedslæsning af hele bogen.
 * Workeren og eval-scriptet bruger de samme funktioner.
 */

/** Højst så mange runder med rettelser pr. kapitel (5d). */
export const MAX_REVISIONS = 2;

/** Et mål fra dommeren på 1 eller 2 er et fund. */
const LOW_SCORE = 2;

const renderParagraphs = (paragraphs: Paragraph[]) =>
  paragraphs.map((p) => `[${p.id}] ${p.text}`).join('\n\n');

// --- 5b: faktatjek pr. påstand ---------------------------------------------

const ClaimsSchema = z.object({
  claims: z.array(z.object({ paragraph: z.string(), text: z.string() })),
});

/**
 * Haiku deler afsnittene i påstande, og Jev tjekker hver påstand mod
 * afsnittets fakta og de svar, de kom fra. Overgange uden fakta tjekkes ikke.
 */
export async function factCheck(
  hooks: AiHooks,
  input: {
    locale: Locale;
    narrator: string;
    paragraphs: Paragraph[];
    facts: LabelledFact[];
    answers: Answer[];
    // Kilder ud over fakta og svar, fx brugerens ønske om en ændring.
    extra?: { label: string; text: string }[];
  },
): Promise<ChapterIssue[]> {
  const checked = input.paragraphs.filter((p) => p.factIds.length > 0);
  if (checked.length === 0) return [];
  const prompt = getPrompt('claims', input.locale);
  const { output } = await parse(hooks, 'claims', ClaimsSchema, {
    haiku: true,
    maxTokens: 16000,
    system: prompt.system,
    messages: [{ role: 'user', content: prompt.render({ paragraphs: renderParagraphs(checked) }) }],
  });

  const byId = new Map(checked.map((p) => [p.id, p]));
  const factsById = new Map(input.facts.map((f) => [f.id, f]));
  const claims = output.claims.flatMap((claim) => {
    const paragraph = byId.get(claim.paragraph);
    if (!paragraph) return [];
    const facts = paragraph.factIds.flatMap((id) => factsById.get(id) ?? []);
    const answers = input.answers.filter((a) =>
      facts.some((f) => f.sourceMessageIds.includes(a.id)),
    );
    return {
      paragraphId: paragraph.id,
      text: claim.text,
      sources: [
        { label: 'facts', text: renderFacts(facts) },
        ...answers.map((a) => ({ label: a.label, text: a.content })),
        ...(input.extra ?? []),
      ],
    };
  });
  const scores = await checkClaims(hooks, { narrator: input.narrator, claims });
  return claims.flatMap((claim, i) =>
    scores[i]! > SUPPORTED
      ? []
      : { kind: 'unsupported_claim' as const, paragraphId: claim.paragraphId, detail: claim.text },
  );
}

// --- 5c: dommeren -----------------------------------------------------------

const Score = z.object({ score: z.number().int(), quote: z.string() });
const JudgeSchema = z.object({
  voice: Score,
  concrete: Score,
  coherence: Score,
  language: Score,
  rewrite: z.array(z.object({ paragraph: z.string(), problem: z.string() })),
});

/** Opus som dommer i et nyt kald uden skrivesamtalen. */
export async function judgeChapter(
  hooks: AiHooks,
  input: { locale: Locale; context: string; title: string; paragraphs: Paragraph[] },
): Promise<ChapterIssue[]> {
  const prompt = getPrompt('chapter-judge', input.locale);
  const { output } = await parse(hooks, 'judge', JudgeSchema, {
    maxTokens: 16000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              chapter: `## ${input.title}\n\n${renderParagraphs(input.paragraphs)}`,
            }),
          },
        ],
      },
    ],
  });
  const ids = new Set(input.paragraphs.map((p) => p.id));
  const scores = (['voice', 'concrete', 'coherence', 'language'] as const).flatMap((measure) =>
    output[measure].score <= LOW_SCORE
      ? {
          kind: 'quality' as const,
          paragraphId: null,
          detail: `${measure} ${output[measure].score}: ${output[measure].quote}`,
        }
      : [],
  );
  const rewrite = output.rewrite.flatMap((r) =>
    ids.has(r.paragraph)
      ? { kind: 'quality' as const, paragraphId: r.paragraph, detail: r.problem }
      : [],
  );
  return [...scores, ...rewrite];
}

// --- 5d: ret kun det, der fejler -------------------------------------------

const RevisedSchema = z.object({
  paragraphs: z.array(z.object({ id: z.string(), text: z.string(), facts: z.array(z.string()) })),
});

/** Opus skriver de afsnit om, der har fund, med besked om hvorfor. */
export async function reviseParagraphs(
  hooks: AiHooks,
  input: {
    locale: Locale;
    context: string;
    brief: Brief;
    paragraphs: Paragraph[];
    issues: ChapterIssue[];
    facts: LabelledFact[];
  },
): Promise<Paragraph[]> {
  const problems = new Map<string, string[]>();
  for (const issue of input.issues) {
    if (issue.paragraphId) {
      problems.set(issue.paragraphId, [
        ...(problems.get(issue.paragraphId) ?? []),
        `${issue.kind}: ${issue.detail}`,
      ]);
    }
  }
  if (problems.size === 0) return input.paragraphs;

  const prompt = getPrompt('paragraph-revise', input.locale);
  const { output } = await parse(hooks, 'revise', RevisedSchema, {
    maxTokens: 16000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              brief: JSON.stringify({
                voice: input.brief.voice,
                phrases: input.brief.phrases,
                tone: input.brief.tone,
              }),
              chapter: renderParagraphs(input.paragraphs),
              targets: [...problems]
                .map(([id, list]) => `[${id}]\n${list.map((p) => `- ${p}`).join('\n')}`)
                .join('\n\n'),
            }),
          },
        ],
      },
    ],
  });
  return applyRevisions(input.paragraphs, output.paragraphs, input.facts, new Set(problems.keys()));
}

/**
 * Gennemlæsning og lås: Opus omskriver de afsnit, Jev har valgt ud fra
 * brugerens ønske. Returnerer hele kapitlet med de omskrevne afsnit sat ind;
 * andre afsnit og nye id'er fra modellen kasseres.
 */
export async function rewriteForRequest(
  hooks: AiHooks,
  input: {
    locale: Locale;
    context: string;
    brief: Brief;
    paragraphs: Paragraph[];
    action: ChapterRequestAction;
    wish: string;
    targets: string[];
    facts: LabelledFact[];
  },
): Promise<Paragraph[]> {
  const prompt = getPrompt('chapter-request', input.locale);
  const targets = new Set(input.targets);
  const { output } = await parse(hooks, 'chapter_request_rewrite', RevisedSchema, {
    maxTokens: 16000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              brief: JSON.stringify({
                voice: input.brief.voice,
                phrases: input.brief.phrases,
                tone: input.brief.tone,
              }),
              chapter: renderParagraphs(input.paragraphs),
              action: input.action,
              wish: input.wish,
              targets: input.paragraphs
                .filter((p) => targets.has(p.id))
                .map((p) => `[${p.id}]`)
                .join('\n'),
            }),
          },
        ],
      },
    ],
  });
  return applyRevisions(input.paragraphs, output.paragraphs, input.facts, targets);
}

/**
 * Skifter de rettede afsnit ud. Kun afsnit, der fandtes og måtte rettes,
 * tæller, og en rettelse uden tekst kasseres (usableRevisions).
 */
function applyRevisions(
  paragraphs: Paragraph[],
  revised: { id: string; text: string; facts: string[] }[],
  facts: LabelledFact[],
  allowed: Set<string>,
): Paragraph[] {
  const byLabel = new Map(facts.map((f) => [f.label, f.id]));
  const updates = new Map(usableRevisions(revised, allowed).map((r) => [r.id, r]));
  return paragraphs.map((p) => {
    const r = updates.get(p.id);
    return r
      ? { id: p.id, text: r.text, factIds: r.facts.flatMap((l) => byLabel.get(l) ?? []) }
      : p;
  });
}

/**
 * 5b-d for ét kapitel: kodetjek (5a, giver checkChapter), faktatjek og dommer,
 * og så højst MAX_REVISIONS runder med rettelser af de afsnit, der fejler.
 * Fundene efter sidste runde gemmes med kapitlet, så de kan markeres.
 */
export async function polishChapter(
  hooks: AiHooks,
  input: {
    locale: Locale;
    context: string;
    narrator: string;
    brief: Brief;
    title: string;
    paragraphs: Paragraph[];
    codeCheck: (paragraphs: Paragraph[]) => ChapterIssue[];
    facts: LabelledFact[];
    answers: Answer[];
  },
): Promise<{ paragraphs: Paragraph[]; issues: ChapterIssue[] }> {
  let paragraphs = input.paragraphs;
  const check = async (ps: Paragraph[], changed: Paragraph[]) => [
    ...input.codeCheck(ps),
    ...(await factCheck(hooks, { ...input, paragraphs: changed })),
  ];
  let issues = [
    ...(await check(paragraphs, paragraphs)),
    ...(await judgeChapter(hooks, {
      locale: input.locale,
      context: input.context,
      title: input.title,
      paragraphs,
    })),
  ];
  for (let round = 0; round < MAX_REVISIONS; round++) {
    const failing = new Set(issues.flatMap((i) => i.paragraphId ?? []));
    if (failing.size === 0) break;
    paragraphs = await reviseParagraphs(hooks, { ...input, paragraphs, issues });
    // Kun de rettede afsnit tjekkes igen af 5b. Dommerens fund er brugt.
    const changed = paragraphs.filter((p) => failing.has(p.id));
    const unchanged = issues.filter(
      (i) => i.kind === 'unsupported_claim' && !failing.has(i.paragraphId ?? ''),
    );
    issues = [...(await check(paragraphs, changed)), ...unchanged];
  }
  // Sikkerhedsnet (#99): en note, der overlevede rettelserne, fjernes, så den
  // ikke vises eller læses op. Fund på afsnit, der forsvandt, smides væk.
  paragraphs = stripNotes(paragraphs);
  const kept = new Set(paragraphs.map((p) => p.id));
  issues = issues.filter(
    (i) => i.kind !== 'note' && (i.paragraphId === null || kept.has(i.paragraphId)),
  );
  return { paragraphs, issues };
}

// --- 6: helhedslæsning ------------------------------------------------------

const ReadSchema = z.object({
  corrections: z.array(
    z.object({ id: z.string(), text: z.string(), facts: z.array(z.string()), reason: z.string() }),
  ),
});

/**
 * Opus læser hele bogen og retter overgange, gentagelser, stavemåder og
 * tidslinje. Svaret er rettelser, ikke en ny bog. Returnerer kapitlerne med
 * rettelserne og id'erne på de ændrede afsnit, som skal tjekkes igen.
 */
export async function readBook(
  hooks: AiHooks,
  input: {
    locale: Locale;
    context: string;
    // locked: kunden har læst kapitlet før købet, så det rettes ikke.
    chapters: { title: string; content: Paragraph[]; locked?: boolean }[];
    facts: LabelledFact[];
  },
): Promise<{ chapters: Paragraph[][]; changed: Set<string> }> {
  const prompt = getPrompt('book-read', input.locale);
  const lockedLabel = input.locale === 'da' ? 'låst' : 'locked';
  const { output } = await parse(hooks, 'book_read', ReadSchema, {
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: input.context, cache_control: { type: 'ephemeral' } },
          {
            type: 'text',
            text: prompt.render({
              book: input.chapters
                .map(
                  (c) =>
                    `## ${c.title}${c.locked ? ` [${lockedLabel}]` : ''}\n\n${renderParagraphs(c.content)}`,
                )
                .join('\n\n'),
            }),
          },
        ],
      },
    ],
  });
  // Rettelser til låste kapitler smides væk, hvis modellen alligevel laver dem.
  const all = new Set(
    input.chapters.filter((c) => !c.locked).flatMap((c) => c.content.map((p) => p.id)),
  );
  // En rettelse uden tekst tæller heller ikke som en ændring.
  const changed = new Set(usableRevisions(output.corrections, all).map((c) => c.id));
  return {
    chapters: input.chapters.map((c) =>
      applyRevisions(c.content, output.corrections, input.facts, changed),
    ),
    changed,
  };
}
