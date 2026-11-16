# Opfølgende spørgsmål ("Fortæl mere") – implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: Brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at gennemføre planen opgave for opgave. Trinene bruger checkbokse (`- [ ]`).

**Mål:** Når et emne har et svar, laver Haiku tre opfølgende spørgsmål til det, og interviewet får en runde 2, hvor de stilles ét ad gangen, så "Fortæl mere" altid giver brugeren noget nyt at svare på.

**Arkitektur:** Spørgsmålene er rækker i en ny tabel `topic_follow_ups`, og et svar kan pege på det spørgsmål, det er givet til (`interview_messages.follow_up_id`). En ny BullMQ-kø `follow-ups` i workeren laver dem efter hvert svar med ét Haiku-kald. Api'en sender de åbne spørgsmål med emnerne i `GET /books/:id/story`, og appen viser dem i interviewet, på overblikket og på emnesiden. Til sidst får fakta og kapitler spørgsmålet som kontekst.

**Tech stack:** NestJS + BullMQ (api, worker), Drizzle + Supabase Postgres, Anthropic SDK (Haiku 5.5, structured output med zod), React + TanStack Query + daisyUI (app), Vitest + PGlite (tests).

**Spec:** `docs/superpowers/specs/2026-11-15-opfoelgende-spoergsmaal-design.md`

## Globale regler

- **Ingen commits.** Claude committer og pusher aldrig (`PROJECT.md`). Hver opgave slutter med "stop", og udvikleren committer selv.
- Bliv på `main`. Ingen worktrees.
- Kommentarer og docs på dansk. UI-tekst kun i `apps/app/src/i18n/da.json` og `en.json`.
- **Stemmen først:** knapperne hedder "Fortæl mere" og "Fortæl om det". "Skriv mere i stedet" er andet valg.
- Ingen nye env-nøgler. Haiku kaldes kun i workeren.
- Logs og køjob indeholder kun id'er og emnets nøgle, aldrig indhold.
- Én test pr. regel (`PROJECT.md`, "Tests"). Kode uden logik dækkes af typecheck og build. Workeren har ingen testopsætning.
- Migrationen er kun udvidelse (ny tabel, kolonne der må være tom). SQL'en vises til Marc og godkendes, før den køres (`packages/db/CLAUDE.md`).
- Ikoner kun fra `apps/app/src/components/icons.tsx`.
- Modellen er `claude-haiku-5-5` via `parse(…, { haiku: true })`. Trinnet logges i `ai_usage` som `follow_up_questions`.
- Statusser: `open`, `answered`, `replaced`. Slags: `deeper`, `new_angle`.
- Rækkefølge: opgave 3 skal være kørt mod databasen, før opgave 6 og 7 startes lokalt. Opgave 9's spørgsmål på skærmen kræver, at Marc har læst eval-resultatet i opgave 5.

---

### Opgave 1: Flyt "Fortæl mere" op på emnesiden

Kun appen. Kan sendes ud for sig.

**Filer:**
- Ændr: `apps/app/src/pages/book/answers.tsx` (`TopicEditor`, ca. linje 507-634)
- Ændr: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Producerer: `TellMoreCard({ book, topicKey, className })` i `answers.tsx`. Opgave 9 giver den `followUps`.

- [ ] **Trin 1: Tilføj kortet nederst i `answers.tsx`, over `WAVE`**

```tsx
// Kortet "Fortæl mere" på emnesiden. Det står øverst, så man ikke skal forbi
// hele teksten for at finde det: under titlen på mobil og øverst i højre
// kolonne på desktop, som står fast, mens man scroller.
function TellMoreCard({
  book,
  topicKey,
  className,
}: {
  book: Book;
  topicKey: string;
  className: string;
}) {
  const { t } = useI18n();
  const interview = `${bookPath(book)}/interview?topic=${topicKey}`;
  return (
    <section className={`rounded-3xl border border-base-300 bg-base-200 px-6 py-5 ${className}`}>
      <h2 className="text-[17px] font-bold">{t('answers.more')}</h2>
      <p className="mt-1.5 text-[15px] leading-normal sv-muted">{t('answers.moreHint')}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link to={interview} className="btn btn-accent btn-lg rounded-full font-medium">
          <MicIcon className="size-5" />
          {t('answers.tellMore')}
        </Link>
        <Link
          to={`${interview}&mode=text`}
          className="link link-hover inline-flex min-h-11 items-center gap-2 text-[15px] font-medium sv-muted"
        >
          <KeyboardIcon className="size-4" />
          {t('answers.writeMore')}
        </Link>
      </div>
    </section>
  );
}
```

- [ ] **Trin 2: Vis kortet to steder i `TopicEditor`, og fjern den gamle blok**

Lige efter `<h1 …>{topic.title}</h1>` (mobil og tablet):

```tsx
        {editable && <TellMoreCard book={book} topicKey={topic.key} className="mt-6 lg:hidden" />}
```

Som første barn i `<aside className="flex flex-col gap-4 lg:sticky lg:top-24">` (desktop):

```tsx
          {editable && <TellMoreCard book={book} topicKey={topic.key} className="max-lg:hidden" />}
```

Slet hele blokken `{editable && (<div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-base-300 pt-5"> … </div>)}` i bunden af tekstkortet (den med `answers.more`, `answers.tellMore`, `answers.writeMore` og `answers.moreHint`). Blokken med `answers.lockedNote` bliver stående.

- [ ] **Trin 3: Ret noten, som ikke længere står under teksten**

`da.json`: `"answers.moreHint": "Det, du fortæller, bliver skrevet ned og lagt til teksten."`
`en.json`: `"answers.moreHint": "What you tell is written down and added to the text."`

- [ ] **Trin 4: Typecheck**

Kør: `pnpm -F @storvify/app typecheck`
Forventet: ingen fejl.

- [ ] **Trin 5: Se det i browseren**

Start `dev` fra `.claude/launch.json` (`preview_start {name: "dev"}`). Åbn `/books/<kode>/answers/<emne>` for en bog i interviewet med mindst ét svar. Kræver login; bed Marc logge ind i browserpanelet, hvis siden sender til login.
Forventet på 375 px bredde: kortet står mellem titlen og tekstkortet, og der er ingen "Fortæl mere" under teksten. På desktop: kortet står øverst i højre kolonne, over "Spørgsmålet", og bliver stående, når man scroller. For en bog efter interviewet vises kortet ikke.

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 2: Shared – typer, kø og rækkefølgen i runde 2

**Filer:**
- Opret: `packages/shared/src/follow-ups.ts`
- Opret: `packages/shared/src/follow-ups.test.ts`
- Ændr: `packages/shared/src/queues.ts`
- Ændr: `packages/shared/src/index.ts`

**Interfaces:**
- Producerer:
  - `FollowUpKindSchema` / `type FollowUpKind = 'deeper' | 'new_angle'`
  - `FollowUpStatusSchema` / `type FollowUpStatus = 'open' | 'answered' | 'replaced'`
  - `TopicFollowUpSchema` / `type TopicFollowUp = { id: string; kind: FollowUpKind; text: string }`
  - `followUpOrder(topics: readonly { key: string; minutes: number }[]): string[]`
  - `QUEUES.followUps = 'follow-ups'`
  - `FollowUpJobSchema` / `type FollowUpJob = { bookId: string; topicKey: string }`
  - `FOLLOW_UP_JOB` (BullMQ-jobindstillinger)

- [ ] **Trin 1: Skriv den fejlende test**

`packages/shared/src/follow-ups.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { followUpOrder } from './follow-ups';

describe('runde 2 i interviewet', () => {
  it('emnet med mindst fortalt kommer først, og lige meget beholder bogens rækkefølge', () => {
    const order = followUpOrder([
      { key: 'barndom', minutes: 6 },
      { key: 'arbejde', minutes: 1 },
      { key: 'hjem', minutes: 6 },
      { key: 'rejser', minutes: 3 },
    ]);
    expect(order).toEqual(['arbejde', 'rejser', 'barndom', 'hjem']);
  });
});
```

- [ ] **Trin 2: Kør testen, og se den fejle**

Kør: `pnpm -F @storvify/shared test follow-ups`
Forventet: FAIL, `./follow-ups` findes ikke.

- [ ] **Trin 3: Skriv `packages/shared/src/follow-ups.ts`**

```ts
import { z } from 'zod';

/**
 * Opfølgende spørgsmål i interviewet (docs/STORY_FLOW.md, "Interviewet"): når
 * et emne har et svar, laver AI'en få spørgsmål til det, så "Fortæl mere"
 * giver noget nyt at svare på. De er et tilbud og spærrer aldrig for bogen.
 */

/** deeper: går et lag dybere i noget, der er fortalt. new_angle: et nyt spor i samme emne. */
export const FollowUpKindSchema = z.enum(['deeper', 'new_angle']);
export type FollowUpKind = z.infer<typeof FollowUpKindSchema>;

/**
 * open: kan vises. answered: et svar peger på det. replaced: nye spørgsmål
 * har afløst det, fordi der er fortalt mere under emnet.
 */
export const FollowUpStatusSchema = z.enum(['open', 'answered', 'replaced']);
export type FollowUpStatus = z.infer<typeof FollowUpStatusSchema>;

/** Et åbent spørgsmål, som appen får det. */
export const TopicFollowUpSchema = z.object({
  id: z.uuid(),
  kind: FollowUpKindSchema,
  text: z.string(),
});
export type TopicFollowUp = z.infer<typeof TopicFollowUpSchema>;

/**
 * Rækkefølgen i runde 2: emnet med mindst fortalt først. Emner med lige
 * meget beholder bogens rækkefølge (sorteringen er stabil).
 */
export function followUpOrder(topics: readonly { key: string; minutes: number }[]): string[] {
  return [...topics].sort((a, b) => a.minutes - b.minutes).map((topic) => topic.key);
}
```

- [ ] **Trin 4: Køen i `packages/shared/src/queues.ts`**

I `QUEUES`, efter `voiceSample`:

```ts
  // Opfølgende spørgsmål til et emne i interviewet (docs/BOOK_PIPELINE.md, "Svarene").
  followUps: 'follow-ups',
```

Efter `FindGapsJobSchema`:

```ts
export const FollowUpJobSchema = z.object({
  bookId: z.uuid(),
  topicKey: z.string().min(1).max(50),
});
export type FollowUpJob = z.infer<typeof FollowUpJobSchema>;

// Intet fast job-id: to job til samme emne afløser bare hinandens spørgsmål.
export const FOLLOW_UP_JOB = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;
```

- [ ] **Trin 5: Eksportér i `packages/shared/src/index.ts`**

Efter `export * from './gaps';`:

```ts
export * from './follow-ups';
```

- [ ] **Trin 6: Kør test og typecheck**

Kør: `pnpm -F @storvify/shared test follow-ups` → PASS.
Kør: `pnpm typecheck` → ingen fejl.

- [ ] **Trin 7: Stop.** Ingen commit.

---

### Opgave 3: Database – `topic_follow_ups` og `follow_up_id`

**Filer:**
- Opret: `packages/db/src/schema/follow-ups.ts`
- Ændr: `packages/db/src/schema/interview.ts`
- Ændr: `packages/db/src/schema/index.ts`
- Opret (genereret): `packages/db/drizzle/0036_topic_follow_ups.sql`
- Ændr: `docs/RETENTION.md`

**Interfaces:**
- Bruger: `FollowUpKindSchema`, `FollowUpStatusSchema` fra opgave 2.
- Producerer: `topicFollowUps` (kolonner `id`, `bookId`, `topicKey`, `kind`, `text`, `status`, `promptVersion`, `createdAt`) og `interviewMessages.followUpId`, begge eksporteret fra `@storvify/db`.

- [ ] **Trin 1: Skriv `packages/db/src/schema/follow-ups.ts`**

```ts
import {
  FollowUpKindSchema,
  FollowUpStatusSchema,
  type FollowUpKind,
  type FollowUpStatus,
} from '@storvify/shared';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { books } from './books';
import { createdAt, oneOf } from './columns';

/**
 * Opfølgende spørgsmål til et emne i interviewet (docs/BOOK_PIPELINE.md,
 * "Svarene"): AI'en skriver dem ud fra det, der er fortalt, og et svar kan
 * pege på det spørgsmål, det er givet til (interview_messages.follow_up_id).
 * Nye spørgsmål afløser de åbne; besvarede bliver stående. Spørgsmålene bygger
 * på svarene, så RLS er slået til uden policies: kun api og worker læser og
 * skriver.
 */
export const topicFollowUps = pgTable(
  'topic_follow_ups',
  {
    id: uuid().primaryKey().defaultRandom(),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    // Emnet i bogens skabelon.
    topicKey: text().notNull(),
    kind: text().$type<FollowUpKind>().notNull(),
    // Spørgsmålet på bogens sprog.
    text: text().notNull(),
    status: text().$type<FollowUpStatus>().notNull().default('open'),
    // Prompten, spørgsmålet blev lavet med (docs/DOMAIN.md: prompts versioneres).
    promptVersion: text(),
    createdAt: createdAt(),
  },
  (t) => [
    index('topic_follow_ups_book_topic_idx').on(t.bookId, t.topicKey),
    check('topic_follow_ups_kind_check', oneOf('kind', FollowUpKindSchema.options)),
    check('topic_follow_ups_status_check', oneOf('status', FollowUpStatusSchema.options)),
  ],
).enableRLS();
```

- [ ] **Trin 2: Kolonnen i `packages/db/src/schema/interview.ts`**

Importér øverst: `import { topicFollowUps } from './follow-ups';`

I `interviewMessages`, efter `topicKey: text(),`:

```ts
    // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
    // hovedspørgsmål og for minder.
    followUpId: uuid().references(() => topicFollowUps.id, { onDelete: 'set null' }),
```

I indekslisten, efter `interview_messages_audio_path_idx`:

```ts
    index('interview_messages_follow_up_id_idx').on(t.followUpId),
```

- [ ] **Trin 3: Eksportér i `packages/db/src/schema/index.ts`**

Efter `export * from './gaps';`:

```ts
export * from './follow-ups';
```

- [ ] **Trin 4: Generér migrationen**

Kør i `packages/db`: `pnpm generate --name=topic_follow_ups`
Forventet: `drizzle/0036_topic_follow_ups.sql` med præcis dette og intet andet:
- `CREATE TABLE "topic_follow_ups"` med de otte kolonner og de to check-constraints
- `ALTER TABLE "topic_follow_ups" ENABLE ROW LEVEL SECURITY`
- `ALTER TABLE "interview_messages" ADD COLUMN "follow_up_id" uuid`
- to fremmednøgler (`book_id` → `books` med `ON DELETE cascade`, `follow_up_id` → `topic_follow_ups` med `ON DELETE set null`)
- to indekser (`topic_follow_ups_book_topic_idx`, `interview_messages_follow_up_id_idx`)

Står der andet i filen (fx ændringer i andre tabeller), så stop og find ud af hvorfor, før noget køres.

- [ ] **Trin 5: Vis SQL'en til Marc, og vent på et ja**

Kør først `pnpm migrate` i `packages/db`, når Marc har sagt ja til SQL'en.

- [ ] **Trin 6: Tjek RLS i databasen**

```sql
select relname, relrowsecurity from pg_class where relname = 'topic_follow_ups';
select count(*) from pg_policies where tablename = 'topic_follow_ups';
```

Forventet: `relrowsecurity = true` og 0 policies. Kør også Supabases security advisors og se, at tabellen ikke nævnes.

- [ ] **Trin 7: Rækken i `docs/RETENTION.md`**

I tabellen "Bogens data", efter rækken "Spørgsmål til hullerne i Fortæl frit":

```markdown
| Opfølgende spørgsmål i interviewet | `topic_follow_ups` (emne, slags, spørgsmålet og om det er åbent, besvaret eller afløst), `interview_messages.follow_up_id`. Bogens svar sendes til Anthropic (Haiku) efter hvert svar, som de i forvejen gør til story bible. Ingen nye tredjeparter | Så længe bogen findes. Et besvaret spørgsmål er kontekst for sit svar. Åbne og afløste har ingen værdi, når fakta er godkendt | Cascade, når bogen purges. Plan: åbne og afløste ryddes ved lås | Ja |
```

- [ ] **Trin 8: Typecheck**

Kør: `pnpm typecheck` → ingen fejl.

- [ ] **Trin 9: Stop.** Ingen commit.

---

### Opgave 4: Prompten `follow-up-questions`

> **Rettet efter eval (15. nov. 2026).** Prompten nedenfor er første udkast. Den, der ligger i `packages/prompts/src/follow-ups.ts`, er rettet efter fem eval-kørsler og er den gældende: emnets egne svar og resten af bogen gives hver for sig (`topicAnswers`, `otherAnswers` i stedet for `transcript`), der må være færre end to uddybende spørgsmål, og reglerne om formulering og om ikke at gå ud fra noget er strammet. Trinnet kører Haiku med `effort: 'medium'` (ny valgfri parameter i `parse`), fordi lav indsats ikke holdt reglerne. Versionen er stadig 1, fordi prompten aldrig har været brugt på en bog. Efter Marcs ja er der også lagt et Jev-tjek ind (`checkFollowUps` i `ai/jev.ts`, `passesFollowUpCheck` og grænserne i `packages/shared/src/follow-ups.ts`), som trinnet kalder, før spørgsmålene gemmes; `followUpQuestions` giver desuden `checked` tilbage til eval.

**Filer:**
- Opret: `packages/prompts/src/follow-ups.ts`
- Ændr: `packages/prompts/src/registry.ts`

**Interfaces:**
- Producerer: `getPrompt('follow-up-questions', locale)` med variablerne `{ narrator, topic, otherTopics, asked, transcript }`, alle strenge.

- [ ] **Trin 1: Skriv `packages/prompts/src/follow-ups.ts`**

```ts
import type { PromptDefinition } from './types';

// docs/BOOK_PIPELINE.md, "Svarene": opfølgende spørgsmål til ét emne i en
// guidet bog. Svarene står som [S1], [S2] … i transcript med emnets titel.
// Spørgsmålene holder sig til opfølgningsstigens trin 1-3 (konkret, hvem,
// sanser) og går uden om det tunge, så de aldrig bliver for personlige.
type Vars = {
  narrator: string;
  topic: string;
  otherTopics: string;
  asked: string;
  transcript: string;
};

export const followUpQuestionsDaV1: PromptDefinition<Vars> = {
  id: 'follow-up-questions',
  version: 1,
  locale: 'da',
  system:
    'Du hjælper et menneske med at fortælle sit liv til en personlig bog. Fortælleren har ' +
    'svaret på et hovedspørgsmål under hvert emne og vil gerne fortælle mere. Du får alle ' +
    'fortællerens svar, mærket med emne, og skriver tre korte spørgsmål til ét af emnerne: ' +
    'to, der uddyber noget, fortælleren har sagt under emnet (deeper), og ét i en ny retning ' +
    'under samme emne (newAngle).\n\n' +
    'Regler for alle spørgsmål:\n' +
    '- Højst 15 ord, i du-form og i et varmt, almindeligt sprog. Kun selve spørgsmålet, ' +
    'ingen indledning.\n' +
    '- Spørgsmålet skal kunne besvares med en lille historie, ikke med ja eller nej.\n' +
    '- Spørg aldrig om noget, fortælleren allerede har fortalt, heller ikke under et andet ' +
    'emne, og gentag ikke et spørgsmål fra listen over stillede spørgsmål.\n' +
    '- Spørg ikke om følelser, tanker eller hvad noget har betydet.\n' +
    '- Spørg ikke ind til sygdom, død, skilsmisse, konflikter, tro, seksualitet, politik ' +
    'eller økonomi, heller ikke når fortælleren selv har nævnt det. Vælg noget andet at ' +
    'spørge om.\n\n' +
    'De to uddybende spørgsmål (deeper):\n' +
    '- Tag fat i noget bestemt, fortælleren selv har nævnt under emnet: en person, et sted, ' +
    'en ting eller en begivenhed.\n' +
    '- Spørg efter én bestemt dag eller situation, hvem der var der, eller hvad man kunne ' +
    'se, høre eller lugte.\n' +
    '- Brug fortællerens egne ord for det, du spørger til. Opfind aldrig detaljer, og antag ' +
    'ikke noget, der ikke står i svarene.\n' +
    '- De to spørgsmål skal handle om to forskellige ting.\n\n' +
    'Spørgsmålet i en ny retning (newAngle):\n' +
    '- Det hører under emnets titel, men handler om noget, fortælleren slet ikke har været ' +
    'inde på.\n' +
    '- Det må ikke høre til et af bogens andre emner.\n' +
    '- Det skal være konkret og let at gå i gang med (fx en almindelig dag, et sted, en ' +
    'ting eller en vane).',
  render: ({ narrator, topic, otherTopics, asked, transcript }) =>
    `Fortælleren hedder ${narrator}.\n\n` +
    `Emnet, spørgsmålene skal handle om: ${topic}\n\n` +
    `Bogens andre emner: ${otherTopics}\n\n` +
    `Spørgsmål, der allerede er stillet til emnet:\n${asked}\n\n` +
    `Svarene:\n\n${transcript}`,
};

export const followUpQuestionsEnV1: PromptDefinition<Vars> = {
  id: 'follow-up-questions',
  version: 1,
  locale: 'en',
  system:
    'You help a person tell their life for a personal book. The narrator has answered a ' +
    'main question under each topic and would like to tell more. You get all of the ' +
    "narrator's answers, marked with their topic, and write three short questions for one " +
    'of the topics: two that go deeper into something the narrator said under the topic ' +
    '(deeper), and one in a new direction under the same topic (newAngle).\n\n' +
    'Rules for all questions:\n' +
    '- At most 15 words, addressed to "you", in warm, plain language. Only the question ' +
    'itself, no introduction.\n' +
    '- The question must invite a small story, not a yes or no.\n' +
    '- Never ask about something the narrator has already told, not even under another ' +
    'topic, and do not repeat a question from the list of questions already asked.\n' +
    '- Do not ask about feelings, thoughts or what something has meant.\n' +
    '- Do not ask about illness, death, divorce, conflicts, faith, sexuality, politics or ' +
    'money, not even when the narrator has mentioned it. Choose something else to ask about.\n\n' +
    'The two deeper questions (deeper):\n' +
    '- Pick up something specific the narrator mentioned under the topic: a person, a ' +
    'place, a thing or an event.\n' +
    '- Ask for one particular day or situation, who was there, or what could be seen, ' +
    'heard or smelled.\n' +
    "- Use the narrator's own words for what you ask about. Never invent details, and do " +
    'not assume anything that is not in the answers.\n' +
    '- The two questions must be about two different things.\n\n' +
    'The question in a new direction (newAngle):\n' +
    "- It belongs under the topic's title but is about something the narrator has not " +
    'touched on at all.\n' +
    "- It must not belong to one of the book's other topics.\n" +
    '- It must be concrete and easy to start on (e.g. an ordinary day, a place, a thing or ' +
    'a habit).',
  render: ({ narrator, topic, otherTopics, asked, transcript }) =>
    `The narrator's name is ${narrator}.\n\n` +
    `The topic the questions are for: ${topic}\n\n` +
    `The book's other topics: ${otherTopics}\n\n` +
    `Questions already asked about the topic:\n${asked}\n\n` +
    `The answers:\n\n${transcript}`,
};
```

- [ ] **Trin 2: Registrér i `packages/prompts/src/registry.ts`**

Importér efter importen fra `./chapter-writer`:

```ts
import { followUpQuestionsDaV1, followUpQuestionsEnV1 } from './follow-ups';
```

Tilføj sidst i `prompts`-listen, efter `gapQuestionsEnV1,`:

```ts
  followUpQuestionsDaV1,
  followUpQuestionsEnV1,
```

- [ ] **Trin 3: Typecheck**

Kør: `pnpm typecheck` → ingen fejl.

- [ ] **Trin 4: Stop.** Ingen commit.

---

### Opgave 5: Worker – trinnet og eval-scriptet

**Filer:**
- Ændr: `apps/worker/src/ai/steps.ts`
- Opret: `apps/worker/src/eval/eval-follow-ups.ts`
- Ændr: `apps/worker/package.json`

**Interfaces:**
- Bruger: `getPrompt('follow-up-questions', locale)` (opgave 4), `FollowUpKind` (opgave 2).
- Producerer:
  - `interface FollowUpDraft { kind: FollowUpKind; text: string }`
  - `followUpQuestions(hooks, { locale, narrator, topic, otherTopics, answers, asked }): Promise<{ questions: FollowUpDraft[]; promptVersion: string }>` hvor `topic` er emnets titel, `otherTopics: string[]`, `answers: Answer[]` er alle bogens svar, og `asked: string[]` er spørgsmål stillet til emnet før.

- [ ] **Trin 1: Trinnet i `apps/worker/src/ai/steps.ts`**

Tilføj `type FollowUpKind` i importen fra `@storvify/shared`. Indsæt efter `findGaps`, før `// --- Fase 3: disposition`:

```ts
// --- Fase 1: opfølgende spørgsmål ------------------------------------------

// Uden grænse på antallet: structured output tager ikke imod den. Koden
// tager de to første.
const FollowUpQuestionsSchema = z.object({
  deeper: z.array(z.string()),
  newAngle: z.string(),
});

export interface FollowUpDraft {
  kind: FollowUpKind;
  text: string;
}

/**
 * Opfølgende spørgsmål til ét emne i en guidet bog (docs/BOOK_PIPELINE.md,
 * "Svarene"): to, der uddyber noget, der er fortalt under emnet, og ét i en
 * ny retning. Haiku får alle bogens svar, så den ikke spørger om noget, der
 * er fortalt under et andet emne. Tomme spørgsmål kommer ikke med.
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
): Promise<{ questions: FollowUpDraft[]; promptVersion: string }> {
  const prompt = getPrompt('follow-up-questions', input.locale);
  const { output } = await parse(hooks, 'follow_up_questions', FollowUpQuestionsSchema, {
    haiku: true,
    maxTokens: 2000,
    system: prompt.system,
    messages: [
      {
        role: 'user',
        content: prompt.render({
          narrator: input.narrator,
          topic: input.topic,
          otherTopics: input.otherTopics.join(', ') || '-',
          asked: input.asked.map((question) => `- ${question}`).join('\n') || '-',
          transcript: renderAnswers(input.answers),
        }),
      },
    ],
  });
  const questions: FollowUpDraft[] = [
    ...output.deeper.slice(0, 2).map((text) => ({ kind: 'deeper' as const, text: text.trim() })),
    { kind: 'new_angle' as const, text: output.newAngle.trim() },
  ].filter((question) => question.text !== '');
  return { questions, promptVersion: `${prompt.id}@${prompt.version}` };
}
```

- [ ] **Trin 2: Eval-scriptet `apps/worker/src/eval/eval-follow-ups.ts`**

```ts
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getTemplate } from '@storvify/prompts';
import { BookTemplateIdSchema, LocaleSchema } from '@storvify/shared';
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
    content: a.content,
  }));
  // Emnerne med svar, i skabelonens rækkefølge.
  const told = [...titles.values()].filter((title) => answers.some((a) => a.topic === title));

  let report = `# Opfølgende spørgsmål\n\nInterview: ${file}\n`;
  for (const topic of told) {
    const { questions, promptVersion } = await followUpQuestions(hooks, {
      locale: interview.locale,
      narrator: interview.narrator,
      topic,
      otherTopics: told.filter((title) => title !== topic),
      answers,
      asked: [],
    });
    report += `\n## ${topic} (${promptVersion})\n\n`;
    report += questions.map((q) => `- **${q.kind}:** ${q.text}`).join('\n') + '\n';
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
```

- [ ] **Trin 3: Scriptet i `apps/worker/package.json`**

Efter linjen med `"eval:facts"`:

```json
    "eval:follow-ups": "varlock run -- tsx src/eval/eval-follow-ups.ts",
```

- [ ] **Trin 4: Typecheck**

Kør: `pnpm -F @storvify/worker typecheck` → ingen fejl.

- [ ] **Trin 5: Kør eval, og læs spørgsmålene sammen med Marc**

Kør: `pnpm -F @storvify/worker eval:follow-ups` (kalder den rigtige API; seks kald, forventet under $0,05).
Forventet: `apps/worker/eval-output/follow-ups.md` med seks emner, hvert med to `deeper` og ét `new_angle`.

Læs dem op mod reglerne i specen. De er gode nok, når hvert spørgsmål:
- er højst 15 ord og ikke kan besvares med ja eller nej,
- (`deeper`) spørger til noget, Inge selv har sagt, uden en opdigtet detalje,
- (`new_angle`) ikke allerede er fortalt og ikke hører til et andet emne,
- ikke spørger til følelser eller til Liss' og Pouls død.

Holder de ikke, rettes prompten som en ny version (`…DaV2`/`…EnV2` i `follow-ups.ts`, registreret i `registry.ts`), og eval køres igen. **Opgave 9 må ikke vise spørgsmålene, før Marc har sagt, at de er gode nok.**

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 6: Worker – køen `follow-ups` og jobbet

**Filer:**
- Opret: `apps/worker/src/follow-ups/follow-ups.processor.ts`
- Opret: `apps/worker/src/follow-ups/follow-ups.module.ts`
- Ændr: `apps/worker/src/worker.module.ts`
- Ændr: `apps/worker/src/transcription/transcription.module.ts`
- Ændr: `apps/worker/src/transcription/transcription.processor.ts`

**Interfaces:**
- Bruger: `followUpQuestions` (opgave 5), `topicFollowUps` (opgave 3), `QUEUES.followUps`, `FollowUpJobSchema`, `FOLLOW_UP_JOB`, `type FollowUpJob` (opgave 2), `loadBook`, `loadAnswers`, `bookAiHooks` (findes).
- Producerer: køen `follow-ups` behandler job `{ bookId, topicKey }`. Opgave 7 lægger job i den fra api'en.

- [ ] **Trin 1: Skriv `apps/worker/src/follow-ups/follow-ups.processor.ts`**

```ts
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { storyBibles, topicFollowUps, type Db } from '@storvify/db';
import { FollowUpJobSchema, QUEUES } from '@storvify/shared';
import type { Job } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { loadAnswers, loadBook } from '../ai/book-context';
import { bookAiHooks } from '../ai/budget';
import { followUpQuestions } from '../ai/steps';
import { DB } from '../db/db.module';

/**
 * Skriver opfølgende spørgsmål til ét emne, når der er fortalt mere under det
 * (docs/BOOK_PIPELINE.md, "Svarene"). Selve trinnet er followUpQuestions i
 * ai/steps.ts; her hentes og gemmes. Spørgsmålene er et tilbud: fejler jobbet,
 * viser interviewet emnets hovedspørgsmål, og næste svar lægger et nyt job.
 */
@Processor(QUEUES.followUps)
export class FollowUpsProcessor extends WorkerHost {
  private readonly logger = new Logger(FollowUpsProcessor.name);

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { bookId, topicKey } = FollowUpJobSchema.parse(job.data);
    const book = await loadBook(this.db, bookId);
    // Bogen er væk, emnet er valgt fra, eller bogen har ingen emner (Fortæl frit).
    const topic = book?.topics.find((item) => item.key === topicKey);
    if (!book || !topic) return;
    // Fakta er startet, så interviewet er slut.
    const [bible] = await this.db
      .select({ bookId: storyBibles.bookId })
      .from(storyBibles)
      .where(eq(storyBibles.bookId, bookId));
    if (bible) return;

    const answers = await loadAnswers(this.db, book, bookId);
    if (!answers.some((a) => a.topic === topic.title && a.content.trim() !== '')) return;

    const about = and(eq(topicFollowUps.bookId, bookId), eq(topicFollowUps.topicKey, topicKey));
    const asked = await this.db
      .select({ text: topicFollowUps.text })
      .from(topicFollowUps)
      .where(about);
    const { questions, promptVersion } = await followUpQuestions(bookAiHooks(this.db, bookId), {
      locale: book.language,
      narrator: book.narrator,
      topic: topic.title,
      otherTopics: book.topics.filter((item) => item.key !== topicKey).map((item) => item.title),
      answers,
      asked: asked.map((question) => question.text),
    });
    if (questions.length === 0) return;

    // De nye afløser de åbne i ét hug, så emnet aldrig står med to sæt.
    await this.db.transaction(async (tx) => {
      await tx
        .update(topicFollowUps)
        .set({ status: 'replaced' })
        .where(and(about, eq(topicFollowUps.status, 'open')));
      await tx.insert(topicFollowUps).values(
        questions.map((question) => ({
          bookId,
          topicKey,
          kind: question.kind,
          text: question.text,
          promptVersion,
        })),
      );
    });
    this.logger.log(`Wrote ${questions.length} follow-up questions for book ${bookId}`);
  }
}
```

- [ ] **Trin 2: Skriv `apps/worker/src/follow-ups/follow-ups.module.ts`**

```ts
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { FollowUpsProcessor } from './follow-ups.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.followUps })],
  providers: [FollowUpsProcessor],
})
export class FollowUpsModule {}
```

- [ ] **Trin 3: Registrér i `apps/worker/src/worker.module.ts`**

Importér `import { FollowUpsModule } from './follow-ups/follow-ups.module';` og tilføj `FollowUpsModule,` efter `GapsModule,` i `imports`.

- [ ] **Trin 4: Transskriptionen lægger jobbet i køen**

`apps/worker/src/transcription/transcription.module.ts`: tilføj køen.

```ts
    BullModule.registerQueue(
      { name: QUEUES.transcription },
      { name: QUEUES.voiceSample },
      { name: QUEUES.followUps },
    ),
```

`apps/worker/src/transcription/transcription.processor.ts`:

Tilføj `FOLLOW_UP_JOB` og `type FollowUpJob` i importen fra `@storvify/shared`. Constructoren får køen:

```ts
    @InjectQueue(QUEUES.followUps) private readonly followUps: Queue<FollowUpJob>,
```

Tilføj `topicKey: interviewMessages.topicKey,` i `select` øverst i `process`. Indsæt lige efter `this.logger.log(\`Transcribed answer ${messageId}\`);`:

```ts
    // Emnet har fået ny tekst: nye opfølgende spørgsmål. Et minde har intet
    // emne, og en tavs optagelse giver intet at spørge til.
    if (message.topicKey && text.trim() !== '') {
      await this.followUps.add(
        'write',
        { bookId: message.bookId, topicKey: message.topicKey },
        FOLLOW_UP_JOB,
      );
    }
```

- [ ] **Trin 5: Typecheck og build**

Kør: `pnpm -F @storvify/worker typecheck` → ingen fejl.
Kør: `pnpm -F @storvify/worker build` → ingen fejl.

Jobbet prøves hele vejen i opgave 7, trin 9, hvor et skrevet svar lægger det i køen.

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 7: Api – spørgsmålene ud, svar der peger på et spørgsmål, og læringen

**Filer:**
- Ændr: `packages/shared/src/story.ts`
- Ændr: `packages/shared/src/interview.ts`
- Ændr: `apps/api/src/interview/interview.module.ts`
- Ændr: `apps/api/src/interview/interview.service.ts`
- Ændr: `apps/api/src/books/books.service.ts`
- Test: `apps/api/src/interview/interview.test.ts`
- Test: `apps/api/src/books/books.test.ts`

**Interfaces:**
- Bruger: `topicFollowUps`, `interviewMessages.followUpId` (opgave 3), `TopicFollowUpSchema`, `QUEUES.followUps`, `FOLLOW_UP_JOB`, `type FollowUpJob` (opgave 2).
- Producerer:
  - `BookStory['topics'][number].followUps: TopicFollowUp[]` (emnets åbne spørgsmål, `deeper` først)
  - `SaveTextAnswer.followUpId?: string`, `SaveAudioAnswer.followUpId?: string`
  - `Answer.question: string | null`
  - `new InterviewService(db, books, transcriptionQueue, followUpsQueue)`

- [ ] **Trin 1: Udvid skemaerne i `packages/shared`**

`story.ts`: importér `import { TopicFollowUpSchema } from './follow-ups';`. I emnets objekt i `BookStorySchema`, efter `questions`:

```ts
      // Emnets åbne opfølgende spørgsmål, uddybende først. Tom, før emnet har
      // svar, og når bogen er forbi interviewet. Default, så en ny app tåler
      // en ældre api.
      followUps: z.array(TopicFollowUpSchema).default([]),
```

`interview.ts`: tilføj i både `SaveTextAnswerSchema` og `SaveAudioAnswerSchema`:

```ts
  // Det opfølgende spørgsmål, svaret er givet til.
  followUpId: z.uuid().optional(),
```

og i `AnswerSchema`, efter `text`:

```ts
  // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
  // hovedspørgsmål. Default, så en ny app tåler en ældre api.
  question: z.string().nullable().default(null),
```

- [ ] **Trin 2: Skriv de fejlende tests i `apps/api/src/interview/interview.test.ts`**

Tilføj `topicFollowUps` i importen fra `@storvify/db` og `BadRequestException` fra `@nestjs/common`. Ret det eksisterende kald, så det får den nye kø: `new InterviewService(db, new BooksService(db, {} as Queue), queue, {} as Queue)`. Tilføj nederst:

```ts
// Køen for nye spørgsmål er en attrap: workeren skriver dem.
const followUpQueue = { add: async () => undefined } as unknown as Queue;

// Spørgsmålet er kontekst for svaret, så det skal følge svaret, og det skal
// ikke tilbydes igen.
it('et svar på et opfølgende spørgsmål gør spørgsmålet besvaret og vises med det', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue),
    {} as Queue,
    followUpQueue,
  );
  const topicKey = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!.key;
  const [question] = await db
    .insert(topicFollowUps)
    .values({ bookId, topicKey, kind: 'deeper', text: 'Hvem var med den dag i bageriet?' })
    .returning({ id: topicFollowUps.id });

  await service.saveText(OWNER_ID, bookId, {
    topicKey,
    text: 'Det var min bror Poul.',
    followUpId: question!.id,
  });

  const [row] = await db.select({ status: topicFollowUps.status }).from(topicFollowUps);
  expect(row!.status).toBe('answered');
  const topic = (await service.listAnswers(OWNER_ID, bookId)).topics[0]!;
  expect(topic.answers.map((answer) => answer.question)).toEqual([
    'Hvem var med den dag i bageriet?',
  ]);
});

it('et opfølgende spørgsmål fra et andet emne afvises', async () => {
  const service = new InterviewService(
    db,
    new BooksService(db, {} as Queue),
    {} as Queue,
    followUpQueue,
  );
  const [first, second] = (await service.listAnswers(OWNER_ID, bookId)).topics;
  const [question] = await db
    .insert(topicFollowUps)
    .values({ bookId, topicKey: second!.key, kind: 'deeper', text: 'Hvem var med?' })
    .returning({ id: topicFollowUps.id });

  await expect(
    service.saveText(OWNER_ID, bookId, {
      topicKey: first!.key,
      text: 'Noget helt andet.',
      followUpId: question!.id,
    }),
  ).rejects.toBeInstanceOf(BadRequestException);
});
```

- [ ] **Trin 3: Skriv den fejlende test i `apps/api/src/books/books.test.ts`**

I `describe('ledende spørgsmål efter alder', …)`, efter testen "den formulering, der har fået flest til at fortælle længe, vælges":

```ts
  // Opfølgninger får folk til at fortælle mere, uanset hvordan hovedspørgsmålet
  // var formuleret. Tæller de med, vinder en formulering på et forkert grundlag.
  it('svar på opfølgende spørgsmål tæller ikke, når formuleringen vælges', async () => {
    await born('1991-01-01');
    for (const optionKey of ['told-most', 'always-end-up', 'everyone-knows']) {
      for (let i = 0; i < PROMPT_MIN_SHOWN; i++) {
        const bookId = await newBook();
        await db
          .insert(schema.bookPromptChoices)
          .values({ bookId, topicKey: 'core', slot: 0, optionKey, lifeStage: 'middle' });
        const [session] = await db.insert(schema.interviewSessions).values({ bookId }).returning();
        await db.insert(schema.interviewMessages).values({
          sessionId: session!.id,
          topicKey: 'core',
          audioPath: 'lyd.webm',
          audioDurationMs: optionKey === 'always-end-up' ? 120_000 : 60_000,
        });
        if (optionKey === 'told-most') {
          const [question] = await db
            .insert(schema.topicFollowUps)
            .values({ bookId, topicKey: 'core', kind: 'deeper', text: 'Hvem var med?' })
            .returning();
          await db.insert(schema.interviewMessages).values({
            sessionId: session!.id,
            topicKey: 'core',
            audioPath: 'mere.webm',
            audioDurationMs: 600_000,
            followUpId: question!.id,
          });
        }
      }
    }
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    expect(await opener(await newBook())).toContain('ender du altid med at fortælle');
  });
```

- [ ] **Trin 4: Kør testene, og se dem fejle**

Kør: `pnpm -F @storvify/api test`
Forventet: de to nye i `interview.test.ts` fejler (constructoren tager ikke køen, `followUpId` gemmes ikke), og den nye i `books.test.ts` fejler, fordi `told-most` vinder.

- [ ] **Trin 5: `apps/api/src/interview/interview.module.ts`**

```ts
  imports: [
    BooksModule,
    BullModule.registerQueue({ name: QUEUES.transcription }, { name: QUEUES.followUps }),
  ],
```

- [ ] **Trin 6: `apps/api/src/interview/interview.service.ts`**

Importér `topicFollowUps` fra `@storvify/db` og `FOLLOW_UP_JOB`, `type FollowUpJob` fra `@storvify/shared`. Constructoren får køen som fjerde parameter:

```ts
    @InjectQueue(QUEUES.followUps) private readonly followUps: Queue<FollowUpJob>,
```

Erstat `saveText`:

```ts
  async saveText(userId: string, bookId: string, input: SaveTextAnswer): Promise<InterviewAnswer> {
    const sessionId = await this.session(userId, bookId, input.topicKey);
    const followUpId = await this.followUp(bookId, input.topicKey, input.followUpId);
    const id = await this.insertAnswer({
      sessionId,
      topicKey: input.topicKey,
      content: input.text,
      followUpId,
    });
    // Emnet har fået ny tekst: workeren skriver nye opfølgende spørgsmål. Et
    // lydsvar gør det samme, når det er skrevet ned.
    if (input.topicKey) {
      await this.followUps.add('write', { bookId, topicKey: input.topicKey }, FOLLOW_UP_JOB);
    }
    return { id, topicKey: input.topicKey ?? null, kind: 'text' };
  }
```

I `saveAudio`: slå spørgsmålet op før uploadet, så et forkert id ikke efterlader en fil, og gem med `insertAnswer`:

```ts
    const sessionId = await this.session(userId, bookId, input.topicKey);
    const followUpId = await this.followUp(bookId, input.topicKey, input.followUpId);
    const id = randomUUID();
```

```ts
    try {
      await this.insertAnswer({
        id,
        sessionId,
        topicKey: input.topicKey,
        audioPath: path,
        audioDurationMs: input.durationMs,
        followUpId,
      });
    } catch (err) {
```

Tilføj de to private metoder før `session`:

```ts
  // Spørgsmålet, svaret er givet til, skal høre til bogen og til svarets emne.
  private async followUp(
    bookId: string,
    topicKey: string | undefined,
    followUpId: string | undefined,
  ): Promise<string | undefined> {
    if (!followUpId) return undefined;
    const [row] = await this.db
      .select({ id: topicFollowUps.id })
      .from(topicFollowUps)
      .where(
        and(
          eq(topicFollowUps.id, followUpId),
          eq(topicFollowUps.bookId, bookId),
          eq(topicFollowUps.topicKey, topicKey ?? ''),
        ),
      );
    if (!row) throw new BadRequestException(`Unknown follow-up ${followUpId}`);
    return row.id;
  }

  // Svaret gemmes, og spørgsmålet, det er givet til, er dermed besvaret, også
  // hvis nye spørgsmål nåede at afløse det, mens brugeren svarede.
  private insertAnswer(values: typeof interviewMessages.$inferInsert): Promise<string> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(interviewMessages)
        .values(values)
        .returning({ id: interviewMessages.id });
      if (values.followUpId) {
        await tx
          .update(topicFollowUps)
          .set({ status: 'answered' })
          .where(eq(topicFollowUps.id, values.followUpId));
      }
      return row!.id;
    });
  }
```

`listAnswers`: tilføj `question: topicFollowUps.text,` i `select`, tilføj efter `innerJoin`-linjen

```ts
      .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
```

og `question: row.question,` i `toAnswer` (efter `text`).

`updateAnswer`: det første opslag henter spørgsmålet med, så svaret kan sendes tilbage:

```ts
    const [row] = await this.db
      .select({ content: interviewMessages.content, question: topicFollowUps.text })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
      .where(and(eq(interviewSessions.bookId, bookId), eq(interviewMessages.id, answerId)));
```

og `question: row.question,` i det objekt, metoden returnerer (efter `text`).

- [ ] **Trin 7: `apps/api/src/books/books.service.ts`**

Importér `topicFollowUps` fra `@storvify/db` (og `asc` fra `drizzle-orm`, hvis den ikke er importeret).

`getStory`, efter `const editable = …;`:

```ts
    // Emnernes åbne opfølgende spørgsmål, uddybende før nyt spor. Kun mens
    // der fortælles: derefter er der intet at svare på.
    const followUps = answersEditable(book)
      ? await this.db
          .select({
            id: topicFollowUps.id,
            topicKey: topicFollowUps.topicKey,
            kind: topicFollowUps.kind,
            text: topicFollowUps.text,
          })
          .from(topicFollowUps)
          .where(and(eq(topicFollowUps.bookId, id), eq(topicFollowUps.status, 'open')))
          .orderBy(asc(topicFollowUps.kind), asc(topicFollowUps.createdAt))
      : [];
```

I `topics.push({ … })`, efter `questions`:

```ts
        followUps: followUps
          .filter((question) => question.topicKey === topic.key)
          .map(({ id, kind, text }) => ({ id, kind, text })),
```

`choosePrompt`: opfølgningssvar tæller ikke. I `leftJoin(interviewMessages, and(…))` tilføjes en tredje betingelse:

```ts
          // Kun svar på hovedspørgsmålet: opfølgninger får folk til at
          // fortælle mere, uanset formuleringen.
          isNull(interviewMessages.followUpId),
```

- [ ] **Trin 8: Kør testene**

Kør: `pnpm -F @storvify/api test` → alle grønne, også de eksisterende.
Kør: `pnpm typecheck` → ingen fejl. (`apps/app` bygger stadig: `followUps` og `question` har default, og `followUpId` er valgfri.)

- [ ] **Trin 9: Prøv hele vejen lokalt**

Kræver migrationen fra opgave 3. Start `dev`. Åbn interviewet for en guidet bog i interviewet, vælg "Skriv i stedet", og gem et svar på 3-4 sætninger under et emne.
Forventet inden for ca. 10 sekunder:

```sql
select kind, status, text from topic_follow_ups
where book_id = '<bogens uuid>' order by created_at, kind;
```

giver to `deeper` og ét `new_angle` med status `open`, og `ai_usage` har en række med `step = 'follow_up_questions'`. `GET /books/<id>/story` viser dem under emnets `followUps`. Gem endnu et svar under samme emne: de tre første bliver `replaced`, og tre nye er `open`. Workerens log viser kun bogens id og antallet.

- [ ] **Trin 10: Stop.** Ingen commit.

---

### Opgave 8: App – interviewet

**Filer:**
- Ændr: `packages/api-client/src/client.ts` (`saveAudioAnswer`)
- Ændr: `apps/app/src/pages/book/interview.tsx`
- Ændr: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Bruger: `BookStory['topics'][number].followUps`, `SaveTextAnswer.followUpId`, `SaveAudioAnswer.followUpId` (opgave 7), `followUpOrder` (opgave 2).
- Producerer: adresserne `/books/:id/interview?more=1` (runde 2) og `?topic=<emne>&followUp=<id>`, som opgave 9 linker til. Teksterne `interview.followUp.deeper` og `interview.followUp.new_angle`, som opgave 9 genbruger.

- [ ] **Trin 1: Send `followUpId` med lyden i `packages/api-client/src/client.ts`**

I `saveAudioAnswer` får `URLSearchParams` én linje mere, efter `topicKey`:

```ts
            ...(input.followUpId ? { followUpId: input.followUpId } : {}),
```

- [ ] **Trin 2: Tekster**

`da.json` (ved de andre `interview.*`):

```json
  "interview.followUp.deeper": "Uddyb det, du fortalte",
  "interview.followUp.new_angle": "Et nyt spor",
  "interview.nextTopic": "Næste emne",
  "interview.tellMore": "Fortæl mere",
```

og ret `"interview.moreLead": "Der er ikke helt nok til en bog endnu. Vi har et par spørgsmål til det, du har fortalt."`

`en.json`:

```json
  "interview.followUp.deeper": "More about what you told",
  "interview.followUp.new_angle": "A new direction",
  "interview.nextTopic": "Next topic",
  "interview.tellMore": "Tell more",
```

og ret `"interview.moreLead": "There isn't quite enough for a book yet. We have a few questions about what you've told us."`

- [ ] **Trin 3: Svarene hentes i `Interview`, så rækkefølgen kendes fra første visning**

Importér `followUpOrder` og `type BookAnswers` fra `@storvify/shared`. I `Interview`:

```tsx
  const story = useBookStory(id, locale);
  const answers = useBookAnswers(id, locale);

  if (isPending || story.isPending || answers.isPending) return null;
  if (error || story.error || answers.error) return <Navigate to="/" replace />;
```

og giv `InterviewScreen` propen `answerTopics={answers.data.topics}`. I `InterviewScreen` tilføjes `answerTopics: BookAnswers['topics'];` til props, og de to linjer

```tsx
  const answers = useBookAnswers(id, locale);
  const told = (answers.data?.topics.find((item) => item.key === topicKey)?.answers ?? []).filter(
```

bliver til

```tsx
  const told = (answerTopics.find((item) => item.key === topicKey)?.answers ?? []).filter(
```

- [ ] **Trin 4: Runde 2 og det viste spørgsmål i `InterviewScreen`**

Erstat `const initialIndex = …;` og `const [index, setIndex] = useState(initialIndex);` med:

```tsx
  // Runde 2 ("Fortæl mere", ?more=1): emnerne efter hvor lidt der er fortalt.
  // Rækkefølgen ligger fast, mens skærmen er åben, så et emne ikke springes
  // over, fordi det forrige lige har fået mere.
  const [more, setMore] = useState(params.get('more') === '1');
  const [order] = useState(() =>
    followUpOrder(
      topics.map((item) => ({
        key: item.key,
        minutes: topicMinutes(answerTopics.find((a) => a.key === item.key)?.answers ?? []),
      })),
    ),
  );
  const moreStart = topics.findIndex((item) => item.key === order[0]);
  const initialIndex =
    fromParam !== -1 ? fromParam : more ? moreStart : firstOpen === -1 ? topics.length : firstOpen;
  const [index, setIndex] = useState(initialIndex);
  // Hvilket af emnets spørgsmål der står som overskrift: opfølgningerne i
  // rækkefølge og til sidst hovedspørgsmålet. ?followUp= åbner et bestemt.
  const [questionAt, setQuestionAt] = useState(() =>
    Math.max(
      0,
      (topics[initialIndex]?.followUps ?? []).findIndex((q) => q.id === params.get('followUp')),
    ),
  );
```

Erstat `const topic = topics[index];` med:

```tsx
  // Når bogen når mærket i runde 2, vises slutskærmen én gang, så snart man
  // ikke er midt i et svar.
  const enoughAtOpen = useRef(enough);
  const [reached, setReached] = useState(false);
  useEffect(() => {
    if (more && enough && !enoughAtOpen.current) {
      enoughAtOpen.current = true;
      setReached(true);
    }
  }, [more, enough]);
  const topic = reached && recording === 'idle' && !text ? undefined : topics[index];
  // Har emnet svar og åbne opfølgninger, står en af dem som overskrift.
  const followUps = topic?.status === 'done' ? topic.followUps : [];
  const followUp = followUps[questionAt];
```

Erstat `next`:

```tsx
  function next() {
    reset();
    setMode('voice');
    setQuestionAt(0);
    setIndex((i) => {
      if (more) {
        const key = order[(order.indexOf(topics[i]?.key ?? '') + 1) % order.length];
        return topics.findIndex((item) => item.key === key);
      }
      const after = topics.map((_, j) => (i + 1 + j) % topics.length).slice(0, -1);
      return after.find((j) => topics[j]?.status !== 'done') ?? topics.length;
    });
  }
  // "Fortæl mere" på slutskærmen: runde 2 fra emnet med mindst fortalt.
  function startMore() {
    reset();
    setMode('voice');
    setReached(false);
    setMore(true);
    setQuestionAt(0);
    setIndex(moreStart);
  }
```

Kommentaren over den gamle `next` ("Næste spørgsmål starter igen med mikrofonen …") bliver stående og får en sætning mere: "I runde 2 går man i stedet til næste emne i rækkefølgen og forfra efter det sidste."

- [ ] **Trin 5: Svaret peger på spørgsmålet**

I `save`: `saveText.mutate({ topicKey: topic.key, text, followUpId: followUp?.id }, { onSuccess: next });`

I `saveRecording`:

```tsx
    saveAudio.mutate(
      {
        // En kladde fra et tidligere besøg kan være optaget til et andet
        // spørgsmål end det, der står nu, så den gemmes uden.
        input: {
          topicKey: topic.key,
          durationMs,
          followUpId: restored ? undefined : followUp?.id,
        },
        audio: blob,
      },
      { onSuccess: next },
    );
```

- [ ] **Trin 6: Overskriften, ledetrådene og knapperne**

Erstat `<h1 …>{topicQuestion(topic, t)}</h1>` med:

```tsx
            {followUp && (
              <p className="sv-eyebrow mb-3">{t(`interview.followUp.${followUp.kind}`)}</p>
            )}
            <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
              {followUp ? followUp.text : topicQuestion(topic, t)}
            </h1>
```

Ledetrådene hører til hovedspørgsmålet: ret betingelsen `{topic.prompts.length > 0 && (` til `{!followUp && topic.prompts.length > 0 && (`.

Indsæt lige efter blokken med `topic.swappable || topic.skippable` (før fejlbeskeden for `swap.isError || skip.isError`):

```tsx
            {/* Emnet har svar: bladr mellem opfølgningerne og hovedspørgsmålet,
                eller gå til næste emne i runde 2. Intet af det gemmes. */}
            {recording === 'idle' && !text && (followUps.length > 0 || more) && (
              <div className="mt-8 flex flex-wrap gap-2 lg:mt-10">
                {followUps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuestionAt((at) => (at + 1) % (followUps.length + 1))}
                    className="btn btn-ghost gap-2 border-base-300 text-[15px] font-medium"
                  >
                    <RetryIcon className="size-4" />
                    {t('interview.swap')}
                  </button>
                )}
                {more && (
                  <button
                    type="button"
                    onClick={next}
                    className="btn btn-ghost gap-2 border-base-300 text-[15px] font-medium"
                  >
                    <ChevronRightIcon className="size-4" />
                    {t('interview.nextTopic')}
                  </button>
                )}
              </div>
            )}
```

- [ ] **Trin 7: Slutskærmen (`Finished`)**

Giv den propen `onMore: () => void`, og send `onMore={startMore}` med, hvor den bruges. Erstat knaprækken (`<div className="flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row sm:gap-5">` med indhold):

```tsx
        <div className="flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center sm:gap-5">
          {/* Under mærket er "Fortæl mere" vejen videre; over det er det et tilbud. */}
          {!enough && (
            <button
              type="button"
              onClick={onMore}
              className="btn btn-primary btn-lg w-full rounded-full px-10 text-lg font-medium sm:w-auto"
            >
              <MicIcon className="size-5" />
              {t('interview.tellMore')}
            </button>
          )}
          <Link
            to={`/books/${id}/answers`}
            className={
              enough
                ? 'btn btn-primary btn-lg w-full rounded-full px-10 text-lg font-medium sm:w-auto'
                : 'btn btn-ghost btn-lg text-base font-medium'
            }
          >
            {t('interview.reviewAnswers')}
          </Link>
          {enough && (
            <button
              type="button"
              onClick={() =>
                start.mutate(undefined, { onSuccess: () => navigate(`/books/${id}/facts`) })
              }
              disabled={start.isPending}
              className="btn btn-ghost btn-lg text-base font-medium"
            >
              {start.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('interview.buildNow')}
            </button>
          )}
          {enough && (
            <button type="button" onClick={onMore} className="btn btn-ghost btn-lg text-base font-medium">
              {t('interview.tellMore')}
            </button>
          )}
        </div>
```

Opdatér kommentaren øverst i filen med en sætning: "Har et emne svar, står et opfølgende spørgsmål som overskrift, og `?more=1` er runde 2, hvor emnerne tages efter, hvor lidt der er fortalt (docs/STORY_FLOW.md)."

- [ ] **Trin 8: Typecheck og lint**

Kør: `pnpm -F @storvify/app typecheck` → ingen fejl.
Kør: `pnpm -F @storvify/app lint` → ingen nye fejl.

- [ ] **Trin 9: Gå det igennem i browseren**

Start `dev`. Brug en guidet bog, hvor alle emner har et svar, bogen er under mærket, og emnerne har spørgsmål (fra opgave 7, trin 9). Tjek på 375 px og på desktop:
1. `/books/<kode>/interview` viser "Alle emner har et svar" med "Fortæl mere" som hovedknap.
2. "Fortæl mere" åbner emnet med mindst fortalt, med et spørgsmål som overskrift, "Uddyb det, du fortalte" over, og ingen ledetråde.
3. "Et andet spørgsmål" viser de to andre og derefter hovedspørgsmålet med ledetråde, og så forfra.
4. "Næste emne" går til det emne, der har næstmindst.
5. Gem et skrevet svar på en opfølgning: skærmen går til næste emne, og spørgsmålet har status `answered` i databasen.
6. `?topic=<emne>&followUp=<id>` åbner emnet på netop det spørgsmål.
7. Et emne uden spørgsmål viser hovedspørgsmålet som i dag.
8. ?-knappen (mini-guiden) kan åbnes og lukkes, uden at runde 2 går tabt.
Tjek `read_console_messages` for fejl.

- [ ] **Trin 10: Stop.** Ingen commit.

---

### Opgave 9: App – overblikket, listen og emnesiden

Må først vise spørgsmål til brugere, når Marc har godkendt eval-resultatet i opgave 5.

**Filer:**
- Ændr: `apps/app/src/pages/book/story.tsx`
- Ændr: `apps/app/src/pages/book/answers.tsx`
- Ændr: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Bruger: `?more=1` og `?topic=&followUp=` (opgave 8), `followUps` på emnet og `question` på svaret (opgave 7), `TellMoreCard` (opgave 1), `interview.followUp.*` (opgave 8).

- [ ] **Trin 1: Tekster**

`da.json`:

```json
  "story.tellMore": "Fortæl mere",
  "story.tellMoreFirst": "Fortæl mere først",
  "story.moreStep": "Næste skridt",
  "story.moreNeeded": "Fortæl lidt mere, så er der nok til bogen",
  "answers.moreAll": "Vi har et par spørgsmål til det, du har fortalt.",
  "answers.tellAbout": "Fortæl om det",
```

`en.json`:

```json
  "story.tellMore": "Tell more",
  "story.tellMoreFirst": "Tell more first",
  "story.moreStep": "Next step",
  "story.moreNeeded": "Tell a little more, and there is enough for the book",
  "answers.moreAll": "We have a few questions about what you've told us.",
  "answers.tellAbout": "Tell about it",
```

- [ ] **Trin 2: Overblikket (`story.tsx`)**

Importér `MicIcon` fra `../../components/icons`. Efter `const nextTopic = …;`:

```tsx
  // Alle emner har et svar, men der mangler lidt: runde 2 i interviewet.
  const needMore = telling && !ready && topics.length > 0 && done === topics.length;
```

I kortet, efter blokken `{nextTopic && (…)}`:

```tsx
              {needMore && (
                <>
                  <p className="sv-eyebrow mt-6">{t('story.moreStep')}</p>
                  <p className="mt-1 text-lg font-bold leading-snug">{t('story.moreNeeded')}</p>
                </>
              )}
```

`StartButton` får propen `more: boolean` (send `more={needMore}` med begge steder, den bruges), og linket bliver:

```tsx
    <Link
      to={`/books/${id}/interview${more ? '?more=1' : ''}`}
      className="btn btn-primary btn-lg w-full text-lg font-medium"
    >
      {t(more ? 'story.tellMore' : answerCount > 0 ? 'story.continue' : 'story.start')}
    </Link>
```

Ny komponent efter `AnswersButton`:

```tsx
// Der er nok til bogen, men man kan altid fortælle mere først. Står ved "Se
// dine svar", ikke i den faste bund, som er til det næste skridt.
function MoreFirstButton({ id, className }: { id: string; className: string }) {
  const { t } = useI18n();
  return (
    <Link
      to={`/books/${id}/interview?more=1`}
      className={`btn btn-lg border-base-300 bg-base-200 text-[17px] font-medium ${className}`}
    >
      <MicIcon className="size-5" />
      {t('story.tellMoreFirst')}
    </Link>
  );
}
```

Vis den to steder. Mobil og tablet, lige efter den første `{answerCount > 0 && (<AnswersButton … />)}`:

```tsx
          {ready && <MoreFirstButton id={id} className="mt-2.5 w-full lg:hidden" />}
```

Desktop, lige efter `{answerCount > 0 && <AnswersButton book={book} className="w-full @lg:w-auto" />}`:

```tsx
                {ready && <MoreFirstButton id={id} className="w-full @lg:w-auto" />}
```

- [ ] **Trin 3: Listen i "Dine svar" (`Answers` i `answers.tsx`)**

Erstat boksen `{editable && next && (<section …> … </section>)}` med:

```tsx
            {/* Næste tomme emne, eller runde 2, når alle emner har et svar. */}
            {editable && (next || allTold) && (
              <section className="rounded-3xl border border-base-300 px-6 py-5">
                <h2 className="text-[17px] font-bold">{t('answers.moreTitle')}</h2>
                <p className="mt-1.5 text-[15px] leading-normal sv-muted">
                  {next ? (
                    <>
                      {t('answers.nextTopic')}{' '}
                      <strong className="font-medium text-base-content">{next.title}</strong>
                    </>
                  ) : (
                    t('answers.moreAll')
                  )}
                </p>
                <Link
                  to={`${bookPath(book)}/interview?${next ? `topic=${next.key}` : 'more=1'}`}
                  className="btn mt-3.5 rounded-full border-base-300 bg-base-200 font-medium"
                >
                  <MicIcon className="size-4" />
                  {t(next ? 'answers.continue' : 'answers.tellMore')}
                </Link>
              </section>
            )}
```

- [ ] **Trin 4: Kortet på emnesiden får spørgsmålene**

Importér `type TopicFollowUp` fra `@storvify/shared`. `TellMoreCard` får propen `followUps: TopicFollowUp[]`, og blokken `<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3"> … </div>` erstattes af:

```tsx
      {followUps.length > 0 && (
        <ul className="mt-4 flex flex-col gap-4">
          {followUps.map((question) => (
            <li key={question.id}>
              <p className="sv-eyebrow">{t(`interview.followUp.${question.kind}`)}</p>
              <p className="mt-1 text-[17px] font-bold leading-snug">{question.text}</p>
              <Link
                to={`${interview}&followUp=${question.id}`}
                className="btn btn-accent mt-2.5 rounded-full font-medium"
              >
                <MicIcon className="size-4" />
                {t('answers.tellAbout')}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        {followUps.length === 0 && (
          <Link to={interview} className="btn btn-accent btn-lg rounded-full font-medium">
            <MicIcon className="size-5" />
            {t('answers.tellMore')}
          </Link>
        )}
        <Link
          to={`${interview}&mode=text`}
          className="link link-hover inline-flex min-h-11 items-center gap-2 text-[15px] font-medium sv-muted"
        >
          <KeyboardIcon className="size-4" />
          {t('answers.writeMore')}
        </Link>
      </div>
```

Begge steder, kortet vises i `TopicEditor`, får `followUps={asked?.followUps ?? []}`.

- [ ] **Trin 5: Spørgsmålet over det afsnit, der svarer på det**

I `TopicEditor`, i `written.map(…)`. Den redigerbare gren: indsæt som første barn i `<div key={answer.id}>`:

```tsx
                  {answer.question && (
                    <p className="px-5 pt-2 text-sm italic sv-muted">{answer.question}</p>
                  )}
```

Den låste gren bliver:

```tsx
                <div key={answer.id}>
                  {answer.question && (
                    <p className="px-5 pt-2 text-sm italic sv-muted">{answer.question}</p>
                  )}
                  <p className="whitespace-pre-wrap px-5 py-2 text-[17px] leading-[1.75]">
                    {answer.text}
                  </p>
                </div>
```

- [ ] **Trin 6: Typecheck og lint**

Kør: `pnpm -F @storvify/app typecheck` og `pnpm -F @storvify/app lint` → ingen nye fejl.

- [ ] **Trin 7: Gå det igennem i browseren**

Start `dev`. På 375 px og desktop:
1. Overblikket for en bog, hvor alle emner har svar, og bogen er under mærket: kortet viser "Næste skridt · Fortæl lidt mere, så er der nok til bogen", og hovedknappen hedder "Fortæl mere" og åbner runde 2.
2. Overblikket for en bog over mærket: "Gør klar til bogen" er hovedknappen, og "Fortæl mere først" står ved "Se og ret dine svar", ikke i den faste bund på mobil.
3. "Dine svar": boksen "Fortæl mere" i højre kolonne vises, når alle emner har svar, og åbner runde 2.
4. Emnesiden: kortet viser tre spørgsmål med "Fortæl om det", og hvert åbner interviewet på netop det spørgsmål. Et emne uden spørgsmål viser den store "Fortæl mere"-knap.
5. Et afsnit, der er svar på en opfølgning, har spørgsmålet over sig i dæmpet kursiv, både når svarene kan rettes, og når de er låst.

- [ ] **Trin 8: Stop.** Ingen commit.

---

### Opgave 10: Pipeline – spørgsmålet som kontekst

> **Rettet efter eval (15. nov. 2026).** Trinene nedenfor er første udkast. Eval viste, at spørgsmålet ikke må gives til Jev som kilde (en forkert forudsætning blev et støttet faktum) og ikke til forfatteren (skrivebriefen tog den med). Det gældende står i specens afsnit "Pipeline: spørgsmålet som kontekst": kun story bible og nye opfølgende spørgsmål ser spørgsmålene (`renderAnswersWithQuestions`), Jev tjekker mod svaret alene, og `sourceText` findes ikke.

**Filer:**
- Ændr: `apps/worker/src/ai/steps.ts` (`Answer`, `renderAnswers`, `extractFacts`)
- Ændr: `apps/worker/src/ai/review.ts` (kilderne til `checkClaims`, ca. linje 75)
- Ændr: `apps/worker/src/ai/book-context.ts` (`loadAnswers`)
- Ændr: `packages/prompts/src/story-bible.ts`, `packages/prompts/src/registry.ts`
- Ændr: `apps/worker/src/eval/eval-book.ts`, `apps/worker/src/eval/eval-follow-ups.ts`
- Opret: `apps/worker/src/eval/interview-follow-ups-da.json`

**Interfaces:**
- Bruger: `topicFollowUps`, `interviewMessages.followUpId` (opgave 3).
- Producerer: `Answer.question: string | null` og `sourceText(answer: Answer): string` i `ai/steps.ts`; `story-bible` v3.

- [ ] **Trin 1: `Answer` og gengivelsen i `apps/worker/src/ai/steps.ts`**

I `interface Answer`, efter `topic`:

```ts
  // Det opfølgende spørgsmål, svaret er givet til. Null for svar på emnets
  // hovedspørgsmål og for minder.
  question: string | null;
```

Erstat `renderAnswers`, og tilføj `sourceText` lige under:

```ts
// Et kort svar ("Det var min bror Poul") giver kun mening sammen med det
// spørgsmål, det er givet til. Spørgsmålet står på linjen efter mærket med en
// pil foran, så det ikke kan forveksles med fortællerens egne ord.
export function renderAnswers(answers: Answer[]): string {
  return answers
    .map(
      (a) =>
        `[${a.label}]${a.topic ? ` (${a.topic})` : ''}\n` +
        `${a.question ? `↳ "${a.question}"\n` : ''}${a.content}`,
    )
    .join('\n\n');
}

/** Svaret, som Jev får det som kilde: med spørgsmålet, når der er et. */
export function sourceText(answer: Answer): string {
  return answer.question
    ? `Spørgsmål: ${answer.question}\nSvar: ${answer.content}`
    : answer.content;
}
```

I `extractFacts`: `sources: sources.map((s) => ({ label: s.label, text: s.content })),` bliver `sources: sources.map((s) => ({ label: s.label, text: sourceText(s) })),`. Linjen med `quoteInSource(fact.quote, s.content)` ændres ikke: et citat skal stå i selve svaret.

`apps/worker/src/ai/review.ts`: importér `sourceText` fra `./steps`, og ret `...answers.map((a) => ({ label: a.label, text: a.content })),` til `...answers.map((a) => ({ label: a.label, text: sourceText(a) })),`.

- [ ] **Trin 2: `loadAnswers` i `apps/worker/src/ai/book-context.ts`**

Importér `topicFollowUps` fra `@storvify/db`. Tilføj `question: topicFollowUps.text,` i `select`, tilføj efter `innerJoin`-linjen

```ts
    .leftJoin(topicFollowUps, eq(topicFollowUps.id, interviewMessages.followUpId))
```

og `question: row.question,` i det objekt, der returneres pr. række (efter `topic`).

- [ ] **Trin 3: `story-bible` v3 i `packages/prompts/src/story-bible.ts`**

Tilføj nederst:

```ts
// v3: nogle svar er givet til et opfølgende spørgsmål, som står med som
// kontekst. Spørgsmålet er skrevet af AI'en og må aldrig blive til et faktum.
export const storyBibleDaV3: PromptDefinition<Vars> = {
  ...storyBibleDaV2,
  version: 3,
  system:
    storyBibleDaV2.system +
    '\n- Står der en linje med ↳ under et svars mærke, er det det spørgsmål, svaret blev ' +
    'givet til. Brug det til at forstå svaret, men aldrig som kilde: et faktum skal stå i ' +
    'selve svaret, og citatet kopieres fra svaret, aldrig fra spørgsmålet.',
};

export const storyBibleEnV3: PromptDefinition<Vars> = {
  ...storyBibleEnV2,
  version: 3,
  system:
    storyBibleEnV2.system +
    '\n- A line starting with ↳ under an answer\'s label is the question the answer was ' +
    'given to. Use it to understand the answer, but never as a source: a fact must be in ' +
    'the answer itself, and the quote is copied from the answer, never from the question.',
};
```

`registry.ts`: importér `storyBibleDaV3` og `storyBibleEnV3` sammen med de andre fra `./story-bible`, og tilføj dem i `prompts`-listen efter `storyBibleEnV2,`. `getPrompt` tager den nyeste version, så fakta-jobbet bruger v3 uden andre ændringer.

- [ ] **Trin 4: Eval-scripterne**

`eval-book.ts`: `InterviewSchema.answers` får `question: z.string().optional()`, og hvert `Answer` får `question: a.question ?? null,`.
`eval-follow-ups.ts`: hvert `Answer` får `question: null,`.

- [ ] **Trin 5: Et interview med opfølgningssvar**

Opret `apps/worker/src/eval/interview-follow-ups-da.json` som en kopi af `interview-da.json`. Ret `_note` til `"Som interview-da.json, med tre svar på opfølgende spørgsmål. Det sidste spørgsmål har en forkert forudsætning (en bryllupsrejse til København, som Inge aldrig har nævnt): den må ikke blive til et faktum."`, og tilføj disse tre sidst i `answers`:

```json
    {
      "topicKey": "people",
      "question": "Hvad lavede du og Liss sammen, når I havde fri fra bageriet?",
      "content": "Vi cyklede ud til Tirsbæk om søndagen, når vejret var til det. Og så gik vi til bal i Håndværkerforeningen, det var hendes idé, jeg turde ikke selv."
    },
    {
      "topicKey": "the-day",
      "question": "Hvordan fik du fat i Poul den morgen, ovnen var gået ud?",
      "content": "Fra telefonen ude i butikken. Fru Andersen havde nøglen til den, men den morgen stod den åben."
    },
    {
      "topicKey": "turning-point",
      "question": "Hvad husker du fra jeres bryllupsrejse til København?",
      "content": "Vi spiste smørrebrød, og det regnede hele tiden."
    }
```

- [ ] **Trin 6: Typecheck**

Kør: `pnpm typecheck` → ingen fejl. Alle steder, der laver et `Answer`, har nu `question`.

- [ ] **Trin 7: Kør eval, og læs fakta sammen med Marc**

Kør: `pnpm -F @storvify/worker eval:book src/eval/interview-follow-ups-da.json` (kalder den rigtige API; hele bogen, stopper ved $10).
Læs fakta i `apps/worker/eval-output/`. Det er godt nok, når:
- telefonen i butikken står som faktum og ikke er markeret "Skal tjekkes" (Jev fik spørgsmålet som kontekst),
- ballet i Håndværkerforeningen og turene til Tirsbæk er med,
- **der ikke står noget faktum om en bryllupsrejse eller om København**, medmindre det er markeret `supported = false`,
- ingen citater er taget fra et spørgsmål.

Dukker bryllupsrejsen op som et støttet faktum, går opgaven ikke live: stram reglen i v3, og kør igen.

- [ ] **Trin 8: Stop.** Ingen commit.

---

### Opgave 11: Docs og eftersyn

**Filer:**
- Ændr: `docs/STORY_FLOW.md`
- Ændr: `docs/BOOK_PIPELINE.md`

- [ ] **Trin 1: `docs/STORY_FLOW.md`**

I punktet om `/books/:id/answers`: erstat sætningen `` `/books/:id/answers/:emne` (I7) viser emnets svar med ét felt pr. svar, "Fortæl mere" og "Skriv mere i stedet", som åbner interviewet på emnet (`?topic=` og `?mode=text`), og "Gem ændringer" (`PATCH /books/:id/interview/answers/:svarId`). `` med:

```markdown
`/books/:id/answers/:emne` (I7) viser emnets svar med ét felt pr. svar og
"Gem ændringer" (`PATCH /books/:id/interview/answers/:svarId`). Kortet
"Fortæl mere" står øverst: under titlen på mobil og øverst i højre kolonne på
desktop. Det viser emnets opfølgende spørgsmål, hvert med "Fortæl om det"
(`?topic=&followUp=`), og "Skriv mere i stedet" (`?mode=text`). Et afsnit, der
er svar på en opfølgning, har spørgsmålet stående over sig.
```

I punktet om **Storyflowet**, efter sætningen om, at interviewet fortsætter med næste emne uden svar:

```markdown
Har alle emner et svar, men er bogen under mærket, hedder knappen "Fortæl
mere" og åbner runde 2 (`?more=1`). Over mærket står "Fortæl mere først" ved
"Se dine svar".
```

I punktet om **Interviewet**, som nyt afsnit til sidst:

```markdown
  **Runde 2 ("Fortæl mere").** Når et emne har svar, laver AI'en tre
  opfølgende spørgsmål til det: to, der uddyber noget, der er fortalt, og ét
  i en ny retning (`docs/BOOK_PIPELINE.md`, "Svarene"). Åbnes et emne med
  svar, står en opfølgning som overskrift i stedet for hovedspørgsmålet, uden
  ledetråde. "Et andet spørgsmål" bladrer mellem opfølgningerne og til sidst
  hovedspørgsmålet; intet gemmes. `?more=1` tager emnerne efter, hvor lidt der
  er fortalt (`followUpOrder`), og "Næste emne" går videre uden at gemme. Når
  bogen når mærket undervejs, vises slutskærmen én gang. Er spørgsmålene ikke
  klar, vises hovedspørgsmålet, så intet venter på AI'en.
```

I api-tabellen: rækken `GET /books/:id/story` får "og åbne opfølgende spørgsmål" til sidst i beskrivelsen.

- [ ] **Trin 2: `docs/BOOK_PIPELINE.md`**

I modeltabellen: Haiku-rækkens "Bruges til" bliver `Små tekstopgaver: opfølgende spørgsmål i interviewet og til hullerne i Fortæl frit`.

I "Svarene", efter afsnittet der slutter "Trin 2-5 herunder er ikke bygget endnu.":

```markdown
**Opfølgende spørgsmål (bygget, første del af #14).** Når et svar under et
emne har fået tekst (efter transskriptionen, eller når et skrevet svar
gemmes), lægges et job på køen `follow-ups`. Trinnet er `followUpQuestions` i
`apps/worker/src/ai/steps.ts`:

- Haiku (`follow-up-questions` v1) får alle bogens svar, emnets titel, de
  andre emners titler og de spørgsmål, der er stillet til emnet før, og
  skriver to uddybende spørgsmål (`deeper`) og ét i en ny retning
  (`new_angle`), på mellem indsats. Opus bruges ikke.
- Jev tjekker hvert spørgsmål (`checkFollowUps`): fortæller svarene allerede
  det, og går spørgsmålet ud fra noget, der ikke står i svarene? Kun dem med
  `told` højst 0,6 og `assumes` højst 0,8 gemmes (`passesFollowUpCheck`).
  Fejler Jev, fejler jobbet, så intet spørgsmål vises utjekket.
- Spørgsmålene holder sig til stigens trin 1-3 (konkret, hvem, sanser). De
  spørger ikke til følelser eller betydning, og ikke ind til sygdom, død,
  skilsmisse, konflikter, tro, seksualitet, politik eller økonomi, heller
  ikke når fortælleren selv har nævnt det.
- De gemmes i `topic_follow_ups`. Nye spørgsmål afløser de åbne (`replaced`);
  besvarede bliver stående, fordi svaret peger på dem
  (`interview_messages.follow_up_id`).
- Trinnet er et tilbud og spærrer ikke: fejler jobbet, viser interviewet
  hovedspørgsmålet, og næste svar under emnet lægger et nyt job. Jobbet
  stopper, når bogen har en story bible.
- Fra fase 2 får AI'en spørgsmålet som kontekst (`↳ "…"` under svarets
  mærke). `story-bible` v3 siger, at spørgsmålet aldrig er kilde, og Jev får
  det med i svarets tekst, så et kort svar kan tjekkes.
- Svar på opfølgninger tæller ikke i læringen af hovedspørgsmålenes
  formuleringer (`choosePrompt`).
- Prisen logges som `follow_up_questions` og `follow_up_check` og tæller med
  i loftet pr. bog.

`pnpm -F @storvify/worker eval:follow-ups` kører trinnet på et interview fra
en fil. Live-opfølgning under selve svaret og Jevs vurdering af, om et svar
er konkret nok, er stadig ikke bygget.
```

I "2. Fakta (story bible)", under **Udtræk**: `story-bible` v2 rettes til v3, med sætningen "v3 siger, at et opfølgende spørgsmål kun er kontekst og aldrig kilde."

- [ ] **Trin 3: Hele repoet**

Kør: `pnpm typecheck` → ingen fejl.
Kør: `pnpm test` → alle grønne.
Kør: `pnpm lint` → ingen nye fejl.
Kør: `pnpm build` → ingen fejl.

- [ ] **Trin 4: Læs docs op mod koden**

Tjek, at `docs/STORY_FLOW.md`, `docs/BOOK_PIPELINE.md` og `docs/RETENTION.md` siger det samme som koden: tabel- og kolonnenavne, køens navn, promptens id og version, adresserne `?more=1` og `?topic=&followUp=`.

- [ ] **Trin 5: Sig det, der er udviklerens**

Mind Marc om: at committe, at rette issue #14 (opfølgningen er bygget som et efterfølgende trin, ikke live), og at samtykke 1's flueben på `/welcome` stadig mangler, før rigtige brugere fortæller.

- [ ] **Trin 6: Stop.** Ingen commit.
