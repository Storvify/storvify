import type { ChapterRequestAction } from '@storvify/shared';
import { choice, noul, TypeSafeClient } from '@typesafe-ai/sdk';
import { ENV } from 'varlock/env';
import type { AiHooks } from './steps';

// docs/BOOK_PIPELINE.md: Jev til beslutninger. USD pr. mio. input-tokens,
// output er gratis.
const PRICE_INPUT = 0.042;

// Over grænsen er påstanden støttet. Alt under, også det usikre bånd 0,3-0,7,
// går til brugeren under "Skal tjekkes" (aldrig gæt).
export const SUPPORTED = 0.7;

const client = new TypeSafeClient({ apiKey: ENV.TYPESAFE_API_KEY_BOOK });

export interface Claim {
  text: string;
  sources: { label: string; text: string }[];
}

/**
 * Sandsynligheden for, at hver påstand står i sine svar. Påstande med de samme
 * svar stilles i ét kald. Fortælleren skal med i state, fordi svarene er i
 * første person: uden navnet kan Jev ikke vide, at "jeg" er fortælleren
 * (dansk-testen i docs/BOOK_PIPELINE.md).
 */
export async function checkClaims(
  hooks: AiHooks,
  input: { narrator: string; claims: Claim[] },
): Promise<number[]> {
  const groups = new Map<string, number[]>();
  input.claims.forEach((claim, i) => {
    const key = claim.sources.map((s) => s.label).join(',');
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });

  const result = new Array<number>(input.claims.length);
  for (const indexes of groups.values()) {
    await hooks.before();
    const questions = Object.fromEntries(
      indexes.map((i) => [
        `c${i}`,
        noul(
          `Står denne påstand i \`answers\`? Svarene er fortalt af \`narrator\` i første person. Påstand: "${input.claims[i]!.text}"`,
          {
            true: 'Svarene siger det, påstanden siger, ordret eller med andre ord.',
            false:
              'Svarene siger noget andet (fx et andet årstal, en anden person eller et andet sted), eller de nævner det slet ikke.',
          },
        ),
      ]),
    );
    const response = await client.systemOne({
      state: { narrator: input.narrator, answers: input.claims[indexes[0]!]!.sources },
      questions,
    });
    const inputTokens = response.usage.input_tokens ?? 0;
    await hooks.after('fact_check', {
      model: response.model,
      inputTokens,
      outputTokens: response.usage.output_tokens ?? 0,
      cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
    });
    for (const i of indexes) result[i] = response.answers[`c${i}`]!.noul;
  }
  return result;
}

/** Under denne sandsynlighed er svarene tydeligt ikke i modstrid. */
export const NO_CONFLICT = 0.3;

/**
 * To tal pr. faktum med alternativer (docs/BOOK_PIPELINE.md, fase 2): om
 * svarene virkelig modsiger hinanden (conflict), og hvilket svar der passer
 * bedst med resten af det, fortælleren har sagt (best, med sandsynlighed).
 * known er bogens andre fakta, så Jev kan regne fx "Jeg var 25" mod et
 * fødselsår. Ét kald pr. faktum.
 */
export async function checkDoubts(
  hooks: AiHooks,
  input: {
    narrator: string;
    known: string[];
    doubts: { question: string; options: string[]; sources: { label: string; text: string }[] }[];
  },
): Promise<{ conflict: number; best: number; probability: number }[]> {
  const result: { conflict: number; best: number; probability: number }[] = [];
  for (const doubt of input.doubts) {
    await hooks.before();
    const options = Object.fromEntries(doubt.options.map((option, i) => [`o${i}`, option]));
    const response = await client.systemOne({
      state: {
        narrator: input.narrator,
        question: doubt.question,
        options,
        answers: doubt.sources,
        known: input.known,
      },
      questions: {
        conflict: noul(
          'Giver `answers` forskellige svar på `question`, så kun ét af `options` kan være rigtigt? Svarene er fortalt af `narrator` i første person.',
          {
            true: 'Svarene siger forskellige ting om det samme, og de kan ikke alle være rigtige.',
            false:
              'Svarene kan godt alle være rigtige på samme tid, fordi de handler om forskellige ting eller siger det samme med andre ord.',
          },
        ),
        best: choice(
          'Hvilket af `options` er det rigtige svar på `question`, når man læser `answers` og `known`? `known` er andre fakta, som fortælleren har fortalt, fx et fødselsår, man kan regne en alder ud fra.',
          options,
        ),
      },
    });
    const inputTokens = response.usage.input_tokens ?? 0;
    await hooks.after('fact_doubt', {
      model: response.model,
      inputTokens,
      outputTokens: response.usage.output_tokens ?? 0,
      cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
    });
    const { conflict, best } = response.answers;
    result.push({
      conflict: conflict.noul,
      best: Number(best.choice.slice(1)),
      probability: best.probabilities[best.choice] ?? 0,
    });
  }
  return result;
}

// Svarene er uafhængige af hinanden, så de tjekkes nogle ad gangen. Ellers
// venter en Livshistorie med 100 svar et halvt minut længere på fakta.
const REAL_AT_ONCE = 8;

/**
 * Sandsynligheden for, at hvert svar er en rigtig fortælling og ikke
 * fyldtekst eller tilfældige ord (docs/BOOK_PIPELINE.md, "Volapyk-tjek"). Ét
 * kald pr. svar, så et svar ikke farver et andet.
 */
export async function checkReal(hooks: AiHooks, input: { answers: string[] }): Promise<number[]> {
  const result = new Array<number>(input.answers.length);
  for (let start = 0; start < input.answers.length; start += REAL_AT_ONCE) {
    await Promise.all(
      input.answers.slice(start, start + REAL_AT_ONCE).map(async (answer, offset) => {
        await hooks.before();
        const response = await client.systemOne({
          state: { answer },
          questions: {
            real: noul('Er `answer` rigtigt sprog, hvor et menneske fortæller eller svarer på noget?', {
              true: 'Svaret er almindelige sætninger på et rigtigt sprog, hvor en person fortæller, husker eller svarer på noget. Det må gerne være kort, rodet, talesprog eller dialekt.',
              false:
                'Svaret er fyldtekst som lorem ipsum, tilfældige bogstaver eller ord, det samme ord igen og igen, testtekst, eller ord uden sammenhæng, som ikke fortæller noget.',
            }),
          },
        });
        const inputTokens = response.usage.input_tokens ?? 0;
        await hooks.after('answer_check', {
          model: response.model,
          inputTokens,
          outputTokens: response.usage.output_tokens ?? 0,
          cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
        });
        result[start + offset] = response.answers.real.noul;
      }),
    );
  }
  return result;
}

/**
 * Sandsynligheden for, at minderne fortæller mindst én konkret episode om
 * hvert punkt (docs/BOOK_PIPELINE.md, fase 1b). Ét kald pr. punkt med de
 * minder, punktet nævnes i.
 */
export async function hasEpisode(
  hooks: AiHooks,
  input: { narrator: string; points: { name: string; sources: { label: string; text: string }[] }[] },
): Promise<number[]> {
  const result: number[] = [];
  for (const point of input.points) {
    await hooks.before();
    const response = await client.systemOne({
      state: { narrator: input.narrator, memories: point.sources },
      questions: {
        episode: noul(
          `Fortæller \`memories\` mindst én konkret episode om "${point.name}"? Minderne er fortalt af \`narrator\` i første person.`,
          {
            true: 'Mindst ét minde fortæller om en bestemt dag, situation eller hændelse med det.',
            false:
              'Det nævnes kun i forbifarten eller i almindelige vendinger, uden en bestemt dag, situation eller hændelse.',
          },
        ),
      },
    });
    const inputTokens = response.usage.input_tokens ?? 0;
    await hooks.after('gap_check', {
      model: response.model,
      inputTokens,
      outputTokens: response.usage.output_tokens ?? 0,
      cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
    });
    result.push(response.answers.episode.noul);
  }
  return result;
}

/**
 * Tre sandsynligheder pr. opfølgende spørgsmål (docs/BOOK_PIPELINE.md,
 * "Svarene"): at svarene allerede fortæller det, der spørges om (told), at
 * spørgsmålet går ud fra noget, der ikke står i svarene (assumes), og at det
 * kræver små detaljer fra ét bestemt øjeblik, som de færreste husker (hard).
 * Det er de fejl, Haiku laver, og som koden ikke kan se. Ét kald for alle
 * emnets spørgsmål, med hele bogens svar.
 */
export async function checkFollowUps(
  hooks: AiHooks,
  input: {
    narrator: string;
    answers: { label: string; text: string }[];
    questions: string[];
  },
): Promise<{ told: number; assumes: number; hard: number }[]> {
  if (input.questions.length === 0) return [];
  await hooks.before();
  const questions = Object.fromEntries(
    input.questions.flatMap((question, i) => [
      [
        `told${i}`,
        noul(
          `Fortæller \`answers\` allerede det, dette spørgsmål beder om? Svarene er fortalt af \`narrator\` i første person. Spørgsmål: "${question}"`,
          {
            true: 'Svarene fortæller det, spørgsmålet beder om, så fortælleren skulle gentage sig selv.',
            false:
              'Svarene fortæller ikke det, spørgsmålet beder om, eller de nævner det kun i forbifarten.',
          },
        ),
      ],
      [
        `hard${i}`,
        noul(
          `Skal fortælleren huske små detaljer fra ét bestemt øjeblik for at svare på dette spørgsmål? Spørgsmål: "${question}"`,
          {
            true: 'Spørgsmålet beder om detaljer fra én bestemt dag eller situation, fx hvad man kunne se, høre eller lugte, eller om flere ting på én gang. De fleste ville ikke kunne huske det mange år efter.',
            false:
              'Spørgsmålet handler om noget, man plejede at gøre, om personer eller steder, man kendte godt, eller lader fortælleren selv vælge, hvad der skal fortælles om.',
          },
        ),
      ],
      [
        `assumes${i}`,
        noul(
          `Går dette spørgsmål ud fra noget, der ikke står i \`answers\`? Svarene er fortalt af \`narrator\` i første person. Spørgsmål: "${question}"`,
          {
            true: 'Spørgsmålet nævner en person, en ting, et sted eller en begivenhed, som svarene ikke nævner, eller som svarene siger noget andet om.',
            false:
              'Alt det bestemte, spørgsmålet nævner, står i svarene, eller spørgsmålet er åbent og går ikke ud fra noget bestemt.',
          },
        ),
      ],
    ]),
  );
  const response = await client.systemOne({
    state: { narrator: input.narrator, answers: input.answers },
    questions,
  });
  const inputTokens = response.usage.input_tokens ?? 0;
  await hooks.after('follow_up_check', {
    model: response.model,
    inputTokens,
    outputTokens: response.usage.output_tokens ?? 0,
    cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
  });
  const answers = response.answers as Record<string, { noul: number }>;
  return input.questions.map((_, i) => ({
    told: answers[`told${i}`]!.noul,
    assumes: answers[`assumes${i}`]!.noul,
    hard: answers[`hard${i}`]!.noul,
  }));
}

/** Under denne sandsynlighed gætter vi ikke på, hvad et ønske betyder. */
export const ROUTE_THRESHOLD = 0.7;

/**
 * Hvad et ønske om en ændring handler om, og hvilke afsnit det rører
 * (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"). Ét kald: et valg for
 * handlingen og ja/nej pr. afsnit. null, når Jev er for usikker på handlingen,
 * eller intet afsnit tydeligt skal ændres.
 */
export async function routeRequest(
  hooks: AiHooks,
  input: { narrator: string; wish: string; paragraphs: { id: string; text: string }[] },
): Promise<{ action: ChapterRequestAction; paragraphIds: string[] } | null> {
  await hooks.before();
  const questions = {
    action: choice('Hvad beder `wish` om at få ændret i `chapter`?', {
      shorten: 'Gøre teksten kortere eller fjerne noget.',
      expand: 'Uddybe, fortælle mere om noget eller tilføje detaljer.',
      tone: 'Ændre tonen, stilen eller ordvalget uden at ændre, hvad der skete.',
      facts: 'Rette noget, der er forkert: et navn, et årstal, et sted eller hvad der skete.',
    }),
    ...Object.fromEntries(
      input.paragraphs.map((p) => [
        `p_${p.id}`,
        noul(
          `Skal afsnittet med id "${p.id}" i \`chapter\` ændres for at opfylde \`wish\`?`,
          {
            true: 'Ønsket handler om dette afsnit, eller om hele kapitlet.',
            false: 'Ønsket handler om noget andet end dette afsnit.',
          },
        ),
      ]),
    ),
  };
  const response = await client.systemOne({
    state: { narrator: input.narrator, wish: input.wish, chapter: input.paragraphs },
    questions,
  });
  const inputTokens = response.usage.input_tokens ?? 0;
  await hooks.after('chapter_request_route', {
    model: response.model,
    inputTokens,
    outputTokens: response.usage.output_tokens ?? 0,
    cost: ((inputTokens * PRICE_INPUT) / 1_000_000).toFixed(6),
  });

  const answers = response.answers as Record<string, { noul: number }> & {
    action: (typeof response.answers)['action'];
  };
  const action = answers.action;
  if (action.probabilities[action.choice] < ROUTE_THRESHOLD) return null;
  const paragraphIds = input.paragraphs
    .filter((p) => answers[`p_${p.id}`]!.noul > ROUTE_THRESHOLD)
    .map((p) => p.id);
  if (paragraphIds.length === 0) return null;
  return { action: action.choice, paragraphIds };
}
