import { noul } from '@typesafe-ai/sdk';
import { ask, marketingJev } from '../ai/jev';
import type { AiHooks } from '../ai/steps';
import type { Concept } from './concepts';
import { englishOf, type Draft } from './drafts';

// Et udkast sorteres kun fra, når Jev er ret sikker på et problem. Tjekket er
// et net under brand-hjernen, og et menneske godkender stadig hvert opslag.
const SURE = 0.7;

// Al tekst i et udkast, som den står i opslaget og på grafikken.
function text(draft: Draft): string {
  return [
    draft.caption,
    draft.headline,
    draft.body,
    ...draft.lines,
    ...draft.slides.flatMap((s) => [s.headline, s.body]),
    // Uddraget, der læses op i en audio-reel.
    draft.excerpt,
  ]
    .filter((t) => t.trim())
    .join('\n');
}

// Teksten på grafikken: rubrik og brødtekst, reelens linjer, første slide og
// uddraget, som audio-reelen viser, mens det læses op.
function graphicText(draft: Draft): string {
  const first = draft.slides[0];
  return [draft.headline, draft.body, ...draft.lines, first?.headline ?? '', first?.body ?? '', draft.excerpt]
    .filter((t) => t.trim())
    .join('\n');
}

/**
 * Brand-hjernens regler, koden selv kan se (docs/MARKETING.md, "Tone og
 * tekst"), på både den danske og den engelske udgave. Gratis, så de tjekkes
 * før Jev.
 */
export function ruleProblems(draft: Draft): string[] {
  const problems = new Set<string>();
  for (const version of [draft, englishOf(draft)]) {
    const all = text(version);
    if (/[–—]|\s-\s/.test(all)) problems.add('tankestreg');
    if ((version.caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 3) problems.add('mere end tre hashtags');
    if (/70\s*\+/.test(all)) problems.add('"70+"');
  }
  return [...problems];
}

/**
 * Det, der kræver en vurdering, stillet til Jev som ja/nej-spørgsmål om den
 * danske udgave i ét kald. Den engelske er en oversættelse af den. problems
 * sorterer buddet fra; appeal er sandsynligheden for, at køberen stopper op,
 * og bruges til at vælge det bedste af et tidspunkts bud.
 */
export async function jevCheck(hooks: AiHooks, draft: Draft, taste: string): Promise<{ problems: string[]; appeal: number }> {
  const response = await ask(
    hooks,
    'social_draft_check',
    {
      // graphic: kun teksten på grafikken, det man ser, før man læser opslaget.
      // taste: vores smag fra admin (taste.ts), tom når vi intet har sagt.
      state: { post: text(draft), graphic: graphicText(draft), taste },
      questions: {
        ...(taste && {
          repeats: noul('Laver `post` den samme fejl som et af de afviste opslag i `taste`, ud fra grunden, der står ved det?', {
            true: 'Opslaget gentager det, der fik et tidligere opslag afvist, fx samme slags uklare krog, samme sælgende tone eller samme kedelige vinkel.',
            false: 'Opslaget undgår det, de afviste opslag blev afvist for.',
          }),
        }),
        clear: noul(
          'En fremmed scroller forbi og ser kun `graphic`. Forstår vedkommende straks, hvad der menes, uden at skulle gætte, hvem der taler, hvad der henvises til, eller hvad pointen er?',
          {
            true: 'Man forstår det med det samme: et klart spørgsmål, en tydelig situation eller en tydelig opfordring.',
            false: 'Man skal gætte: et citat uden afsender, et stednavn eller en hændelse uden forklaring, eller en pointe, der først giver mening med opslagsteksten.',
          },
        ),
        human: noul(
          'Lyder `post` som et varmt og ærligt menneske, der fortæller, og ikke som en reklame eller en robot?',
          {
            true: 'Teksten er nærværende og konkret og lyder, som et menneske ville skrive den.',
            false: 'Teksten er tom, opreklameret eller generisk, som en annonce eller en robot.',
          },
        ),
        pressure: noul('Presser `post` læseren til at købe med det samme?', {
          true: 'Teksten stresser læseren, fx med "køb nu", "sidste chance" eller "skynd dig".',
          false: 'Teksten oplyser roligt, også hvis den nævner en frist, fx til jul.',
        }),
        writes: noul('Siger eller antyder `post`, at fortælleren selv skriver bogen eller sine erindringer?', {
          true: 'Teksten siger, at fortælleren skriver, fx "skriv dine erindringer" eller "sæt dig og skriv".',
          false: 'Teksten siger, at man fortæller med stemmen, og at bogen skrives for en, eller den nævner det ikke.',
        }),
        sensitive: noul('Nævner `post` en persons helbred, sygdom, tro, politik eller seksualitet?', {
          true: 'Teksten nævner fx en sygdom, en diagnose, en tro, et politisk standpunkt eller en seksualitet.',
          false: 'Teksten nævner intet af det.',
        }),
        fakeCustomer: noul(
          'Antyder `post`, at en person på et foto eller i teksten er en kunde, eller giver det en person et navn, en alder eller et citat, uden at det er et ordret citat fra en bog med samtykke?',
          {
            true: 'Teksten giver en person navn, alder eller citat, eller siger, at personen har brugt Storvify, og det er ikke et ordret citat fra en bog med samtykke.',
            false: 'Teksten taler generelt og knytter ingen bestemt person til Storvify, eller den citerer ordret og uden navn fra en bog med samtykke.',
          },
        ),
        // Køberen er oftest et voksent barn, der giver bogen til en forælder over 60.
        appeal: noul(
          'Ville en voksen, der tænker på at give sin mor eller far over 60 en gave, stoppe op ved `post` og få lyst til at vide mere?',
          {
            true: 'Opslaget rører ved noget konkret og nært, fx forældrenes historier, og vækker lyst til at give dem videre.',
            false: 'Opslaget er generisk eller taler ikke til en, der tænker på sine forældre.',
          },
        ),
      },
    },
    marketingJev,
  );
  const { clear, human, pressure, writes, sensitive, fakeCustomer, appeal, repeats } = response.answers;
  return {
    problems: [
      ...(clear!.noul <= 1 - SURE ? ['grafikken var uklar'] : []),
      ...(human!.noul <= 1 - SURE ? ['lød som reklame'] : []),
      ...(pressure!.noul >= SURE ? ['pres for at købe'] : []),
      ...(writes!.noul >= SURE ? ['antydede at fortælleren skriver selv'] : []),
      ...(sensitive!.noul >= SURE ? ['følsomt emne'] : []),
      ...(fakeCustomer!.noul >= SURE ? ['antydede en kunde'] : []),
      ...(repeats && repeats.noul >= SURE ? ['gentog en afvist fejl'] : []),
    ],
    appeal: appeal!.noul,
  };
}

/**
 * Det bedste af et tidspunkts bud: blandt dem, der består tjekket, det, Jev
 * tror mest på, at køberen stopper op ved. Består intet, er draft null, og
 * problems siger hvorfor.
 */
export async function bestDraft(
  hooks: AiHooks,
  candidates: Draft[],
  taste: string,
): Promise<{ draft: Draft | null; problems: string[] }> {
  let best: { draft: Draft; appeal: number } | null = null;
  const problems = new Set<string>();
  for (const draft of candidates) {
    // Kodens regler først, så Jev kun spørges om det, der kan bestå.
    const rules = ruleProblems(draft);
    const check = rules.length > 0 ? { problems: rules, appeal: 0 } : await jevCheck(hooks, draft, taste);
    if (check.problems.length > 0) {
      check.problems.forEach((p) => problems.add(p));
      continue;
    }
    if (!best || check.appeal > best.appeal) best = { draft, appeal: check.appeal };
  }
  return { draft: best?.draft ?? null, problems: [...problems] };
}

/**
 * Hvor godt et koncept er, som Jev ser det (0-1): overraskende og samtidig
 * til at forstå (et kryptisk koncept er ikke godt, bare fordi det er nyt).
 * Spørgsmålet er bevidst ikke "ville køberen stoppe op": det belønner det
 * genkendelige, og reglerne tjekkes alligevel på det færdige opslag.
 */
export async function conceptNovelty(hooks: AiHooks, concept: Concept): Promise<number> {
  const response = await ask(
    hooks,
    'social_concept_pick',
    {
      state: { concept: `${concept.hook}\n${concept.idea}\nMan ser: ${concept.visual}` },
      questions: {
        novel: noul(
          'Er `concept` en idé, man ikke har set mange gange før i reklamer for gaver, erindringer eller slægtsforskning, og som er konkret nok til, at man ser en bestemt situation for sig?',
          {
            true: 'Konceptet er uventet og konkret, fx et bestemt spørgsmål, en bestemt ting eller en bestemt scene, man ikke har tænkt på før.',
            false: 'Konceptet er forudsigeligt eller abstrakt, fx "bevar minderne", et fotoalbum eller "den perfekte gave".',
          },
        ),
        clear: noul(
          'Forstår man med det samme, hvad `concept` handler om, og at det har med at bevare en forælders historier at gøre, også uden at kende Storvify?',
          {
            true: 'Det er tydeligt, hvad opslaget handler om, at det handler om at bevare en forælders eller bedsteforælders historier, og hvorfor det angår læseren.',
            false: 'Konceptet er kryptisk, indforstået eller uden for kontekst; man skal gætte, hvad det handler om.',
          },
        ),
      },
    },
    marketingJev,
  );
  return response.answers.novel!.noul * response.answers.clear!.noul;
}
