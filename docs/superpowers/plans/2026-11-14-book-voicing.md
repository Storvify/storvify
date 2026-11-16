# Oplæsning af hele bogen – implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: Brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at gennemføre planen opgave for opgave. Trinene bruger checkbokse (`- [ ]`).

**Mål:** Når en bog er købt og har en stemme, læser workeren hele bogen op (egen klon eller Ida/Mads) til én mp3 pr. kapitel, mens appen viser trinnet "Bogen læses op".

**Arkitektur:** Rene regler (segmenter, tider, lydens loft, trinnet `voicing`) ligger i `packages/shared`. En ny tabel `chapter_audio` holder én række pr. kapitel. Api'ens `BookAudioService.start` opretter rækkerne og lægger jobbet `book` på køen `audio`, når bogen er betalt og har en stemme. Workeren laver én klon, læser kapitlerne op afsnit for afsnit og samler dem med ffmpeg.

**Tech stack:** NestJS + BullMQ (api, worker), Drizzle (Postgres), Supabase Storage, ElevenLabs TTS, ffmpeg/ffprobe, React + TanStack Query, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-14-book-voicing-design.md`

> **Allerede bygget (15. nov., afspilleren):** `ChapterWordSchema`,
> `BookAudioSchema` og `ChapterTrackSchema` i `packages/shared/src/book-audio.ts`
> samt `api.books.audio`, `api.books.chapterTrack`, `useBookAudio` og
> `useChapterTrack` i api-klienten. Opgave 1 og 6 skal bruge dem, ikke lave dem
> igen. Api'en skal også svare på `GET /books/:id/audio/:chapterId` med
> `ChapterTrack` (signeret url, længde, ord), som afspilleren bruger
> (`docs/superpowers/plans/2026-11-15-bogafspiller.md`, fase 0).

## Globale regler

- **Ingen commits.** Claude committer og pusher aldrig (`PROJECT.md`). Hver opgave slutter med "stop".
- **Forudsætning:** stemmeprøve-arbejdet og stemmevalget i købsboksen er committet af udvikleren, før opgave 1 starter.
- Bliv på `main`. Ingen worktrees.
- Kommentarer og docs på dansk. UI-tekst kun i `apps/app/src/i18n/da.json` og `en.json`.
- Logs og køjob indeholder kun id'er og tal.
- Én test pr. regel (`PROJECT.md`, "Tests").
- **Migrationen køres ikke af implementeren.** Den genereres, og controlleren viser SQL'en til udvikleren og får et ja (`packages/db/CLAUDE.md`).
- Model `eleven_multilingual_v2`. Pris `AUDIO_PRICE_PER_1000_CHARS = 0.3` USD. Lydens loft: forventet pris × 1,2. Segmenter højst `MAX_SEGMENT_CHARS = 9000` tegn.
- Trinvægte: `sample` 5 (før 10), `voicing` 5, så alle andre procenter er uændrede.
- Job-id `book-audio-${bookId}`, jobnavn `book`, kø `audio`. Klonens navn `storvify-${bookId}-${Date.now()}`.
- `AUDIO_CONCURRENCY = 3`.
- Bøger, der er købt før ændringen (ingen rækker i `chapter_audio`), er "Klar" uden lydbog.

---

### Opgave 1: Shared – regler, typer og trinnet `voicing`

**Filer:**
- Opret: `packages/shared/src/book-audio.ts`, `packages/shared/src/book-audio.test.ts`
- Ændr: `packages/shared/src/index.ts`, `packages/shared/src/flow.ts`, `packages/shared/src/progress.ts`, `packages/shared/src/flow.test.ts`, `packages/shared/src/queues.ts`, `packages/shared/src/sample.ts`

**Interfaces:**
- Producerer:
  - `AUDIO_PRICE_PER_1000_CHARS = 0.3`, `MAX_SEGMENT_CHARS = 9000`
  - `interface AudioSegment { paragraphId: string; offset: number; text: string }`
  - `audioSegments(chapter: { title: string; content: { id: string; text: string }[] }): AudioSegment[]` (titlen har `paragraphId: 'title'`)
  - `ChapterWordSchema` / `ChapterWord = SampleWord & { paragraphId: string }`
  - `joinTimings(parts: { paragraphId: string; offset: number; words: SampleWord[]; durationMs: number }[]): ChapterWord[]`
  - `audioBudget(chars: number): number`
  - `StockVoiceSchema` / `StockVoice` (`'ida' | 'mads'`), `ChooseStockVoiceSchema` / `ChooseStockVoice` (`{ voice?: StockVoice }`, default `{}`)
  - `BookAudioSchema` / `BookAudio` (`{ voice: SampleVoice; chapters: { chapterId, index, title, status: AudioTrackStatus }[] }`)
  - `BookAudioJobSchema` / `BookAudioJob` (`{ bookId }`), `bookAudioJobId(bookId)`, `BOOK_AUDIO_JOB`
  - Trinnet `voicing` i `BookStageSchema`; `bookProgress` tager `audio?: { done: number; total: number } | null`

- [ ] **Trin 1: Skriv de fejlende tests**

`packages/shared/src/book-audio.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { audioBudget, audioSegments, joinTimings, MAX_SEGMENT_CHARS } from './book-audio';

describe('audioSegments', () => {
  it('gør titlen og hvert afsnit til et segment og deler lange afsnit ved en sætning', () => {
    const sentence = 'Vi boede over bageriet i Fjordgade. ';
    const long = sentence.repeat(Math.ceil((MAX_SEGMENT_CHARS + 100) / sentence.length));
    const segments = audioSegments({
      title: 'Barndommen',
      content: [
        { id: 'p1', text: 'Jeg blev født i 1948.' },
        { id: 'p2', text: long },
      ],
    });
    expect(segments[0]).toEqual({ paragraphId: 'title', offset: 0, text: 'Barndommen' });
    expect(segments[1]).toEqual({ paragraphId: 'p1', offset: 0, text: 'Jeg blev født i 1948.' });
    const parts = segments.filter((s) => s.paragraphId === 'p2');
    expect(parts.length).toBe(2);
    expect(parts.every((p) => p.text.length <= MAX_SEGMENT_CHARS)).toBe(true);
    expect(parts[0]!.text.endsWith('.')).toBe(true);
    expect(parts[1]!.offset).toBe(long.indexOf(parts[1]!.text));
  });
});

describe('joinTimings', () => {
  it('forskyder tiderne med de foregående segmenters længde og tegnene med segmentets offset', () => {
    const words = joinTimings([
      { paragraphId: 'title', offset: 0, durationMs: 1500, words: [{ from: 0, to: 4, start: 0.1, end: 0.6 }] },
      { paragraphId: 'p1', offset: 10, durationMs: 2000, words: [{ from: 0, to: 3, start: 0.2, end: 0.5 }] },
    ]);
    expect(words).toEqual([
      { paragraphId: 'title', from: 0, to: 4, start: 0.1, end: 0.6 },
      { paragraphId: 'p1', from: 10, to: 13, start: 1.7, end: 2 },
    ]);
  });
});

describe('audioBudget', () => {
  it('er den forventede pris for bogens tegn plus 20 %', () => {
    expect(audioBudget(10_000)).toBeCloseTo(3.6);
  });
});
```

I `packages/shared/src/flow.test.ts`, tilføj (ved de andre `bookProgress`-tests, importér `bookProgress` hvis den ikke er importeret):

```ts
describe('oplæsningen', () => {
  const written = {
    method: 'guided' as const,
    setupStep: null,
    factsStatus: 'approved' as const,
    outlineStatus: 'chosen' as const,
    writing: { status: 'written' as const, done: 3, total: 3, locked: true },
    readAloud: 'voice' as const,
    paid: true,
  };

  it('er vores tur, mens kapitlerne læses op, og klar uden lydbog fra før', () => {
    expect(bookProgress({ ...written, audio: { done: 1, total: 3 } })).toEqual({
      stage: 'voicing',
      percent: 97,
      actor: 'storvify',
    });
    expect(bookProgress({ ...written, audio: null }).stage).toBe('ready');
    expect(bookProgress({ ...written, audio: { done: 3, total: 3 } }).stage).toBe('ready');
  });
});
```

- [ ] **Trin 2: Kør testene og se dem fejle**

Kør: `cd packages/shared && npx vitest run src/book-audio.test.ts src/flow.test.ts`
Forventet: FAIL (`book-audio` findes ikke; `voicing` er ikke et trin).

- [ ] **Trin 3: `packages/shared/src/book-audio.ts`**

```ts
import { z } from 'zod';
import { AudioTrackStatusSchema, SampleVoiceSchema, SampleWordSchema, STOCK_VOICES, type SampleWord } from './sample';

/**
 * Oplæsningen af hele bogen (docs/BOOK_PIPELINE.md, "Oplæsning"): et kapitel
 * læses op segment for segment (titlen og hvert afsnit), og tiderne samles til
 * ét kapitel. Reglerne bruges af workeren og testes her.
 */

/** USD pr. 1000 tegn på vores ElevenLabs-plan (elevenlabs.io/pricing/api). */
export const AUDIO_PRICE_PER_1000_CHARS = 0.3;

/** ElevenLabs tager ca. 10.000 tegn pr. kald; vi holder os under med luft. */
export const MAX_SEGMENT_CHARS = 9000;

export interface AudioSegment {
  // Afsnittets id, eller 'title' for kapitlets titel.
  paragraphId: string;
  // Hvor i afsnittets tekst segmentet starter (et langt afsnit deles).
  offset: number;
  text: string;
}

/** Titlen og hvert afsnit; et afsnit over MAX_SEGMENT_CHARS deles ved sidste sætning før grænsen. */
export function audioSegments(chapter: {
  title: string;
  content: { id: string; text: string }[];
}): AudioSegment[] {
  const segments: AudioSegment[] = [{ paragraphId: 'title', offset: 0, text: chapter.title }];
  for (const paragraph of chapter.content) {
    let offset = 0;
    while (offset < paragraph.text.length) {
      const rest = paragraph.text.slice(offset);
      if (rest.length <= MAX_SEGMENT_CHARS) {
        segments.push({ paragraphId: paragraph.id, offset, text: rest });
        break;
      }
      const window = rest.slice(0, MAX_SEGMENT_CHARS);
      const end = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
      const cut = end > 0 ? end + 1 : MAX_SEGMENT_CHARS;
      segments.push({ paragraphId: paragraph.id, offset, text: rest.slice(0, cut) });
      offset += cut;
      while (paragraph.text[offset] === ' ') offset += 1;
    }
  }
  return segments;
}

export const ChapterWordSchema = SampleWordSchema.extend({ paragraphId: z.string() });
export type ChapterWord = z.infer<typeof ChapterWordSchema>;

/** Segmenternes ord som ét kapitel: tider efter de foregående segmenter, tegn efter offset. */
export function joinTimings(
  parts: { paragraphId: string; offset: number; words: SampleWord[]; durationMs: number }[],
): ChapterWord[] {
  const words: ChapterWord[] = [];
  let elapsed = 0;
  for (const part of parts) {
    const shift = elapsed / 1000;
    for (const word of part.words) {
      words.push({
        paragraphId: part.paragraphId,
        from: word.from + part.offset,
        to: word.to + part.offset,
        start: word.start + shift,
        end: word.end + shift,
      });
    }
    elapsed += part.durationMs;
  }
  return words;
}

/** Lydens loft for en bog i USD: den forventede pris for tegnene plus 20 %. */
export function audioBudget(chars: number): number {
  return (chars / 1000) * AUDIO_PRICE_PER_1000_CHARS * 1.2;
}

export const StockVoiceSchema = z.enum(STOCK_VOICES);
export type StockVoice = z.infer<typeof StockVoiceSchema>;

/** Valget af Ida eller Mads. Ældre apps sender ingen body; så bliver det Ida. */
export const ChooseStockVoiceSchema = z.object({ voice: StockVoiceSchema.optional() }).default({});
export type ChooseStockVoice = z.infer<typeof ChooseStockVoiceSchema>;

/** Oplæsningen til ventesiden: stemmen og hvert kapitels status. */
export const BookAudioSchema = z.object({
  voice: SampleVoiceSchema,
  chapters: z.array(
    z.object({
      chapterId: z.uuid(),
      index: z.number().int(),
      title: z.string(),
      status: AudioTrackStatusSchema,
    }),
  ),
});
export type BookAudio = z.infer<typeof BookAudioSchema>;
```

Hvis `STOCK_VOICES` ikke kan bruges direkte i `z.enum` (den er `as const satisfies`), skriv `z.enum(['ida', 'mads'])` og bevar `satisfies`-tjekket ved at tilføje `const _check: readonly StockVoice[] = STOCK_VOICES;` – kun hvis typecheck kræver det.

I `packages/shared/src/index.ts`: tilføj `export * from './book-audio';` efter `./sample`.

- [ ] **Trin 4: Køen i `queues.ts`**

Sidst i filen:

```ts
// Hele bogen læses op i ét job med én klon (docs/BOOK_PIPELINE.md, "Oplæsning").
export const BookAudioJobSchema = z.object({
  bookId: z.uuid(),
});
export type BookAudioJob = z.infer<typeof BookAudioJobSchema>;

/** Fast id, så en bog højst læses op i ét job ad gangen. */
export function bookAudioJobId(bookId: string): string {
  return `book-audio-${bookId}`;
}

// Fjernes ved succes og endelig fejl, så oplæsningen kan startes igen.
export const BOOK_AUDIO_JOB = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;
```

- [ ] **Trin 5: Trinnet `voicing`**

`flow.ts`: i `BookStageSchema` indsæt `'voicing'` mellem `'sample'` og `'ready'`. I `STAGES`:

```ts
  // Brugeren hører smagsprøven, vælger stemme (evt. sin egen) og køber bogen.
  sample: { weight: 5, actor: 'user' },
  // Hele bogen læses op efter købet. Vores tur.
  voicing: { weight: 5, actor: 'storvify' },
  ready: { weight: 0, actor: 'user' },
```

`progress.ts`: tilføj til inputtypen

```ts
  // Oplæsningen af hele bogen: kapitler med lyd ud af alle. Null for en bog
  // uden oplæsning (købt før lydbøgerne).
  audio?: { done: number; total: number } | null;
```

og erstat linjen `return book.paid && book.readAloud ? at('ready', 0) : at('sample', 0);` med

```ts
        if (!book.paid || !book.readAloud) return at('sample', 0);
        const audio = book.audio;
        return audio && audio.done < audio.total
          ? at('voicing', audio.done / audio.total)
          : at('ready', 0);
```

Ret kommentaren over, så den siger, at bogen læses op efter købet og først er klar bagefter.

`sample.ts`: ingen ændring af typer; tjek kun, at `STOCK_VOICES` og `SampleWordSchema` er eksporteret.

- [ ] **Trin 6: Kør tests og typecheck**

Kør: `pnpm --filter @storvify/shared test` → alle består (eksisterende `flow.test.ts`-tal er uændrede, fordi totalen stadig er 100).
Kør: `pnpm --filter @storvify/shared typecheck` og `pnpm --filter @storvify/shared build`.

- [ ] **Trin 7: Stop.** Ingen commit.

---

### Opgave 2: Database – `chapter_audio` og `books.stock_voice`

**Filer:**
- Ændr: `packages/db/src/schema/audio.ts`, `packages/db/src/schema/books.ts`
- Genereret: `packages/db/drizzle/0035_book_voicing.sql` (+ meta)

**Interfaces:**
- Bruger: `AudioTrackStatusSchema`, `SampleVoiceSchema`, `STOCK_VOICES`, `ChapterWord`, `StockVoice`.
- Producerer: `chapterAudio` (Drizzle-tabel), `books.stockVoice`.

- [ ] **Trin 1: Kolonnen**

I `books.ts` efter `readAloud`:

```ts
    // Ida eller Mads, når readAloud er 'text'. Null for egen stemme og for
    // bøger fra før; oplæsningen bruger så Ida.
    stockVoice: text().$type<StockVoice>(),
```

og i constraints: `check('books_stock_voice_check', oneOf('stock_voice', STOCK_VOICES)),`. Ret kommentaren på `readAloud`: "egen stemme ('voice') eller en af Storvifys ('text')". Importér `STOCK_VOICES` og `type StockVoice` fra `@storvify/shared`.

- [ ] **Trin 2: Tabellen**

I `audio.ts`, efter `audioTracks`:

```ts
/**
 * Hele bogens oplæsning (docs/BOOK_PIPELINE.md, "Oplæsning"): én række pr.
 * kapitel, oprettet som 'queued', når bogen er købt og har en stemme. Lyden
 * ligger i `book-audio` som `{bookId}/chapters/{chapterId}.mp3`, og ordene
 * med tider gemmes til afspilleren. En bog uden rækker er købt før
 * lydbøgerne. Uden policies: kun api og worker læser den.
 */
export const chapterAudio = pgTable(
  'chapter_audio',
  {
    id: uuid().primaryKey().defaultRandom(),
    chapterId: uuid()
      .notNull()
      .unique()
      .references(() => bookChapters.id, { onDelete: 'cascade' }),
    bookId: uuid()
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    voice: text().$type<SampleVoice>().notNull(),
    status: text().$type<AudioTrackStatus>().notNull().default('queued'),
    storagePath: text(),
    durationMs: integer().notNull().default(0),
    words: jsonb().$type<ChapterWord[]>().notNull().default([]),
    error: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('chapter_audio_book_id_idx').on(t.bookId),
    check('chapter_audio_voice_check', oneOf('voice', SampleVoiceSchema.options)),
    check('chapter_audio_status_check', oneOf('status', AudioTrackStatusSchema.options)),
  ],
).enableRLS();
```

Importér `index` fra `drizzle-orm/pg-core`, `bookChapters` fra `./chapters` og `type ChapterWord` fra `@storvify/shared`. Tjek, at `schema/index.ts` eksporterer `audio.ts` (det gør den for `audioTracks`).

- [ ] **Trin 3: Generér migrationen (kør den ikke)**

Kør: `pnpm --filter @storvify/shared build && cd packages/db && pnpm generate --name=book_voicing`
Forventet: en ny `drizzle/0035_book_voicing.sql` med `ALTER TABLE "books" ADD COLUMN "stock_voice"`, check-constrainten, `CREATE TABLE "chapter_audio"`, foreign keys, indeks og `ENABLE ROW LEVEL SECURITY`. Ingen `DROP`. Kør **ikke** `pnpm migrate`. Skriv SQL'en ind i rapporten.

- [ ] **Trin 4: Build og typecheck**

Kør: `pnpm --filter @storvify/db build` og `pnpm --filter @storvify/db typecheck`.

- [ ] **Trin 5: Stop.** Ingen commit.

---

### Opgave 3: Worker – ElevenLabs-hjælpere og jobbet `book`

**Filer:**
- Opret: `apps/worker/src/audio/elevenlabs.ts`, `apps/worker/src/audio/book-voicing.ts`, `apps/worker/src/audio/mp3.ts`
- Ændr: `apps/worker/src/audio/audio.processor.ts`, `apps/worker/src/audio/audio.module.ts`, `apps/worker/src/ai/budget.ts`

**Interfaces:**
- Bruger: `audioSegments`, `joinTimings`, `audioBudget`, `AUDIO_PRICE_PER_1000_CHARS`, `BookAudioJobSchema`, `QUEUES.audio`, `BOOK_AUDIO_BUCKET`, `VOICE_SAMPLE_BUCKET`, `chapterAudio`, `bookChapters`, `books`, `aiUsage`, `voices`.
- Producerer: `speak(voiceId, text, context?)`, `toWords(text, alignment)`, `STOCK_VOICE_IDS`, `MODEL`, `withOwnClone(db, storage, bookId, use)`, `deleteVoice(voiceId)`, `listClones()` (bruges i opgave 4), `AUDIO_CONCURRENCY`.

- [ ] **Trin 1: Flyt ElevenLabs-kaldene til `elevenlabs.ts`**

Flyt fra `audio.processor.ts` uden at ændre adfærd: `ELEVENLABS`, `MODEL`, `STOCK_VOICE_IDS`, `Alignment`, `speak`, `toWords`. Udvid `speak` med sammenhæng:

```ts
export async function speak(
  voiceId: string,
  text: string,
  context: { previousText?: string; nextText?: string } = {},
): Promise<{ audio: Buffer; alignment: Alignment }> {
  const response = await fetch(
    `${ELEVENLABS}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
      // Teksten før og efter, så tonefaldet hænger sammen mellem afsnittene.
      body: JSON.stringify({
        text,
        model_id: MODEL,
        previous_text: context.previousText,
        next_text: context.nextText,
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Text to speech failed with ${response.status}: ${await response.text()}`);
  }
  const body = (await response.json()) as { audio_base64: string; alignment: Alignment };
  return { audio: Buffer.from(body.audio_base64, 'base64'), alignment: body.alignment };
}
```

Flyt også `withClone` ud som en funktion, så både teaser og bog bruger den, og navngiv klonen med tidspunktet, så oprydningen kan se alderen:

```ts
const CLONE_PREFIX = 'storvify-';

/** Klonens navn: bogen og hvornår den blev lavet, så oprydningen kan se alderen. */
function cloneName(bookId: string): string {
  return `${CLONE_PREFIX}${bookId}-${Date.now()}`;
}

/** Bogen og tidspunktet ud af et klonnavn, eller null for andre stemmer. */
export function parseCloneName(name: string): { bookId: string; createdAt: number } | null {
  const match = /^storvify-([0-9a-f-]{36})-(\d+)$/.exec(name);
  return match ? { bookId: match[1]!, createdAt: Number(match[2]) } : null;
}

// Klonen laves af bogens skabers stemmeprøve og slettes, uanset hvordan det går
// (docs/DOMAIN.md, "Stemmen").
export async function withOwnClone<T>(
  db: Db,
  storage: StorageClient,
  bookId: string,
  use: (voiceId: string) => Promise<T>,
): Promise<T> {
  // (kroppen fra den nuværende AudioProcessor.withClone, med form.append('name', cloneName(bookId))
  //  og DELETE via deleteVoice i finally; fejl ved sletning logges med voiceId og status)
}

export async function deleteVoice(voiceId: string): Promise<boolean> {
  const removed = await fetch(`${ELEVENLABS}/voices/${voiceId}`, {
    method: 'DELETE',
    headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
  });
  return removed.ok;
}

/** Vores kloner på kontoen (navne fra cloneName). */
export async function listClones(): Promise<{ voiceId: string; bookId: string; createdAt: number }[]> {
  const response = await fetch(`${ELEVENLABS}/voices`, {
    headers: { 'xi-api-key': ENV.ELEVENLABS_API_KEY },
  });
  if (!response.ok) throw new Error(`Listing voices failed with ${response.status}`);
  const { voices } = (await response.json()) as { voices: { voice_id: string; name: string }[] };
  return voices.flatMap((voice) => {
    const parsed = parseCloneName(voice.name);
    return parsed ? [{ voiceId: voice.voice_id, ...parsed }] : [];
  });
}
```

Kroppen af `withOwnClone` er den nuværende `withClone` flyttet uændret, bortset fra navnet og at loggeren er en modul-`Logger('ElevenLabs')`. `StorageClient` er typen af `createClient(...).storage` (brug `ReturnType<typeof createClient>['storage']`). `AudioProcessor` bruger nu `withOwnClone(this.db, this.storage, bookId, …)` og de flyttede funktioner. Teaseren skal opføre sig som før. `PRICE_PER_1000_CHARS` i processoren erstattes af `AUDIO_PRICE_PER_1000_CHARS` fra `@storvify/shared`.

- [ ] **Trin 2: mp3-hjælpere i `mp3.ts`**

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Længden af en lydfil i ms, målt med ffprobe. */
export async function durationMs(file: string): Promise<number> {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=nw=1:nk=1',
    file,
  ]);
  return Math.round(Number(stdout.trim()) * 1000);
}

/** Sætter mp3-filer efter hinanden til én mp3 (genkodet, så længderne passer). */
export async function concatMp3(inputs: string[], output: string): Promise<void> {
  const joined = inputs.map((_, i) => `[${i}:a]`).join('');
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap((input) => ['-i', input]),
    '-filter_complex', `${joined}concat=n=${inputs.length}:v=0:a=1[out]`,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}
```

- [ ] **Trin 3: Loftet på $15 tæller ikke lyden**

I `apps/worker/src/ai/budget.ts`, `spentOn`: tilføj `ne(aiUsage.step, 'book_audio')` til where-betingelsen (`and(eq(aiUsage.bookId, bookId), ne(aiUsage.step, 'book_audio'))`). Ret kommentaren: "Loftet gælder teksten. Hele bogens lyd har sit eget loft (book-voicing.ts)."

- [ ] **Trin 4: `book-voicing.ts`**

```ts
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { aiUsage, bookChapters, books, chapterAudio, type Db } from '@storvify/db';
import {
  AUDIO_PRICE_PER_1000_CHARS,
  audioBudget,
  audioSegments,
  BOOK_AUDIO_BUCKET,
  BookAudioJobSchema,
  joinTimings,
  type Paragraph,
  type SampleVoice,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { UnrecoverableError, type Job } from 'bullmq';
import { and, asc, eq, ne, sum } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { isFinalFailure } from '../ai/budget';
import { DB } from '../db/db.module';
import { sendMail, SUPPORT_EMAIL } from '../mail/mail';
import { MODEL, speak, STOCK_VOICE_IDS, toWords, withOwnClone } from './elevenlabs';
import { concatMp3, durationMs } from './mp3';

interface PendingChapter {
  rowId: string;
  chapterId: string;
  title: string;
  content: Paragraph[];
}

/**
 * Hele bogen læst op (docs/BOOK_PIPELINE.md, "Oplæsning"): én klon for hele
 * bogen, ét kapitel ad gangen, afsnit for afsnit, samlet til én mp3 pr.
 * kapitel. Kapitler med lyd springes over, så et nyt forsøg fortsætter. Lyden
 * har sit eget loft (audioBudget); loftet på $15 gælder teksten.
 */
@Injectable()
export class BookVoicing {
  private readonly logger = new Logger(BookVoicing.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(@Inject(DB) private readonly db: Db) {}

  async run(job: Job): Promise<void> {
    const { bookId } = BookAudioJobSchema.parse(job.data);
    const rows = await this.db
      .select({
        rowId: chapterAudio.id,
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        title: bookChapters.title,
        content: bookChapters.content,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    if (rows.length === 0) return;
    const pending = rows.filter((row) => row.status !== 'ready');
    const voice: SampleVoice = rows[0]!.voice;
    const chars = rows
      .flatMap((row) => audioSegments(row))
      .reduce((total, segment) => total + segment.text.length, 0);
    const budget = audioBudget(chars);

    const read = async (voiceId: string) => {
      for (const chapter of pending) await this.voiceChapter(bookId, chapter, voiceId, budget);
    };
    try {
      if (pending.length > 0) {
        if (voice === 'own') await withOwnClone(this.db, this.storage, bookId, read);
        else await read(STOCK_VOICE_IDS[voice]);
      }
    } catch (err) {
      if (isFinalFailure(job, err)) await this.fail(bookId, err);
      throw err;
    }
    await this.db.update(books).set({ status: 'ready' }).where(eq(books.id, bookId));
    this.logger.log(`Voiced book ${bookId}: ${rows.length} chapters`);
  }

  private async voiceChapter(bookId: string, chapter: PendingChapter, voiceId: string, budget: number) {
    const segments = audioSegments(chapter);
    const dir = await mkdtemp(join(tmpdir(), 'book-audio-'));
    try {
      const files: string[] = [];
      const parts = [];
      for (const [i, segment] of segments.entries()) {
        await this.checkBudget(bookId, budget);
        const { audio, alignment } = await speak(voiceId, segment.text, {
          previousText: segments[i - 1]?.text,
          nextText: segments[i + 1]?.text,
        });
        const file = join(dir, `${i}.mp3`);
        await writeFile(file, audio);
        files.push(file);
        parts.push({
          paragraphId: segment.paragraphId,
          offset: segment.offset,
          words: toWords(segment.text, alignment),
          durationMs: await durationMs(file),
        });
        await this.db.insert(aiUsage).values({
          bookId,
          step: 'book_audio',
          model: MODEL,
          inputTokens: 0,
          outputTokens: 0,
          cost: ((segment.text.length / 1000) * AUDIO_PRICE_PER_1000_CHARS).toFixed(6),
        });
      }
      const output = join(dir, `${randomUUID()}.mp3`);
      await concatMp3(files, output);
      const path = `${bookId}/chapters/${chapter.chapterId}.mp3`;
      const { error } = await this.storage
        .from(BOOK_AUDIO_BUCKET)
        .upload(path, await readFile(output), { contentType: 'audio/mpeg', upsert: true });
      if (error) throw error;
      await this.db
        .update(chapterAudio)
        .set({
          status: 'ready',
          storagePath: path,
          durationMs: parts.reduce((total, part) => total + part.durationMs, 0),
          words: joinTimings(parts),
          error: null,
        })
        .where(eq(chapterAudio.id, chapter.rowId));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  // Lydens eget loft: stopper et job, der gentager sig, uden nye forsøg.
  private async checkBudget(bookId: string, budget: number) {
    const [row] = await this.db
      .select({ spent: sum(aiUsage.cost) })
      .from(aiUsage)
      .where(and(eq(aiUsage.bookId, bookId), eq(aiUsage.step, 'book_audio')));
    const spent = Number(row?.spent ?? 0);
    if (spent >= budget) {
      throw new UnrecoverableError(`Audio budget reached ($${spent.toFixed(2)} of $${budget.toFixed(2)})`);
    }
  }

  // Sidste forsøg: kapitlerne uden lyd bliver failed, og support får besked.
  private async fail(bookId: string, err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    await this.db
      .update(chapterAudio)
      .set({ status: 'failed', error: message })
      .where(and(eq(chapterAudio.bookId, bookId), ne(chapterAudio.status, 'ready')));
    await sendMail({
      to: SUPPORT_EMAIL,
      subject: `Oplæsningen fejlede: ${bookId}`,
      text: `Oplæsningen af bogen ${bookId} fejlede efter sidste forsøg. Fejlen står i chapter_audio.error.`,
    });
  }
}
```

Bemærk: `audioSegments(row)` får hele rækken; den bruger kun `title` og `content`. Fejlmeddelelsen i `error` kan indeholde ElevenLabs' svartekst, men ingen bogtekst.

- [ ] **Trin 5: Processoren og modulet**

I `audio.processor.ts`:

```ts
// Køens loft: hvert job holder højst én klon, så loftet er antal stemmepladser i
// brug. Ret tallet efter ElevenLabs-planens pladser.
export const AUDIO_CONCURRENCY = 3;
```

`AudioProcessor` implementerer `OnModuleInit`, får `@InjectQueue(QUEUES.audio) private readonly queue: Queue` og `private readonly bookVoicing: BookVoicing` i constructoren, og:

```ts
  async onModuleInit() {
    await this.queue.setGlobalConcurrency(AUDIO_CONCURRENCY);
  }

  async process(job: Job): Promise<void> {
    if (job.name === 'book') return this.bookVoicing.run(job);
    return this.teaser(job);
  }
```

Den nuværende `process`-krop flyttes uændret til `private async teaser(job: Job)`. `audio.module.ts`: `providers: [AudioProcessor, BookVoicing]`.

- [ ] **Trin 6: Typecheck og build**

Kør: `pnpm --filter @storvify/db --filter @storvify/shared build`, så `pnpm --filter @storvify/worker typecheck` og `pnpm --filter @storvify/worker build`.

- [ ] **Trin 7: ffmpeg-tjek af `concatMp3` og `durationMs`**

I en mappe i `/private/tmp`: lav to mp3'er (`ffmpeg -f lavfi -i sine=frequency=440:duration=2 -c:a libmp3lame a.mp3`, og 3 s for `b.mp3`), kør `concatMp3` og `durationMs` via et lille `npx tsx`-script (eller de samme ffmpeg/ffprobe-kommandoer), og bekræft ca. 5000 ms. Slet filerne bagefter.

- [ ] **Trin 8: Stop.** Ingen commit.

---

### Opgave 4: Worker – oprydning af kloner og purge af kapitellyd

**Filer:**
- Ændr: `apps/worker/src/retention/retention.processor.ts`, `apps/worker/src/retention/retention.module.ts`

**Interfaces:**
- Bruger: `listClones()`, `deleteVoice(voiceId)` fra `../audio/elevenlabs`, `chapterAudio`, `QUEUES.audio`.

- [ ] **Trin 1: Modulet**

`retention.module.ts`: registrér også `QUEUES.audio` (`BullModule.registerQueue({ name: QUEUES.retention }, { name: QUEUES.audio })`).

- [ ] **Trin 2: Oprydningsjobbet**

I `retention.processor.ts`: ny konstant `DELETE_ORPHAN_CLONES = 'delete-orphan-clones'`, scheduler hver time i `onModuleInit`, gren i `process`, og injicér `@InjectQueue(QUEUES.audio) private readonly audioQueue: Queue`.

```ts
  // Kloner lever kun i et lydjob (docs/DOMAIN.md, "Stemmen"). Et nedbrud kan
  // efterlade en; den slettes, når den er over en time gammel, og dens bog ikke
  // har et lydjob i gang (en hel bog kan tage længere end en time).
  private async deleteOrphanClones(): Promise<void> {
    const active = await this.audioQueue.getJobs(['active']);
    const busy = new Set(active.map((job) => (job.data as { bookId?: string }).bookId));
    const cutoff = Date.now() - 60 * 60 * 1000;
    for (const clone of await listClones()) {
      if (clone.createdAt > cutoff || busy.has(clone.bookId)) continue;
      if (await deleteVoice(clone.voiceId)) {
        this.logger.log(`Deleted orphan clone for book ${clone.bookId}`);
      } else {
        this.logger.error(`Could not delete orphan clone for book ${clone.bookId}`);
      }
    }
  }
```

- [ ] **Trin 3: Purge af slettede bøger tager kapitlernes lyd**

I `purgeDeletedBooks`: hent også `chapterAudio.storagePath` for slettede bøger (samme join og betingelse som for `audioTracks`) og slet dem fra `BOOK_AUDIO_BUCKET` sammen med teaserens filer. Rækkerne følger med cascade.

- [ ] **Trin 4: Typecheck og build**

Kør: `pnpm --filter @storvify/worker typecheck` og `build`.

- [ ] **Trin 5: Stop.** Ingen commit.

---

### Opgave 5: Api – start oplæsningen, valget af Ida/Mads og `GET /audio`

**Filer:**
- Opret: `apps/api/src/book-audio/book-audio.module.ts`, `book-audio.service.ts`, `book-audio.controller.ts`
- Ændr: `apps/api/src/app.module.ts`, `apps/api/src/sample/sample.service.ts`, `apps/api/src/sample/sample.module.ts`, `apps/api/src/voice/voice.service.ts`, `apps/api/src/voice/voice.controller.ts`, `apps/api/src/voice/voice.module.ts`, `apps/api/src/books/books.service.ts`

**Interfaces:**
- Bruger: `chapterAudio`, `books.stockVoice`, `BookAudioSchema`, `ChooseStockVoiceSchema`, `BOOK_AUDIO_JOB`, `bookAudioJobId`, `BookAudioJob`.
- Producerer: `BookAudioService.start(bookId): Promise<void>`, `BookAudioService.get(userId, bookId): Promise<BookAudio>`, `GET /books/:id/audio`, `POST /books/:id/voice/text` med body `{ voice?: 'ida' | 'mads' }`.

- [ ] **Trin 1: `BookAudioService`**

```ts
/**
 * Oplæsningen af hele bogen (docs/BOOK_PIPELINE.md, "Oplæsning"). Starter,
 * når bogen er betalt og har en stemme: én queued-række pr. kapitel og ét job
 * på køen audio. Idempotent: rækker, der findes, og et job i gang røres ikke.
 */
@Injectable()
export class BookAudioService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly books: BooksService,
    @InjectQueue(QUEUES.audio) private readonly queue: Queue<BookAudioJob>,
  ) {}

  async start(bookId: string): Promise<void> {
    const [book] = await this.db
      .select({ paidAt: books.paidAt, readAloud: books.readAloud, stockVoice: books.stockVoice })
      .from(books)
      .where(eq(books.id, bookId));
    if (!book?.paidAt || !book.readAloud) return;
    const voice: SampleVoice = book.readAloud === 'voice' ? 'own' : (book.stockVoice ?? 'ida');
    await this.db.transaction(async (tx) => {
      const chapters = await tx
        .select({ id: bookChapters.id })
        .from(bookChapters)
        .where(eq(bookChapters.bookId, bookId));
      if (chapters.length === 0) return;
      await tx
        .insert(chapterAudio)
        .values(chapters.map((chapter) => ({ chapterId: chapter.id, bookId, voice })))
        .onConflictDoNothing({ target: chapterAudio.chapterId });
      await tx.update(books).set({ status: 'generating_audio' }).where(eq(books.id, bookId));
    });
    await this.queue.add('book', { bookId }, { ...BOOK_AUDIO_JOB, jobId: bookAudioJobId(bookId) });
  }

  // Til ventesiden. Kun en betalt bog med oplæsning har rækker.
  async get(userId: string, bookId: string): Promise<BookAudio> {
    await this.books.get(userId, bookId);
    const rows = await this.db
      .select({
        chapterId: chapterAudio.chapterId,
        voice: chapterAudio.voice,
        status: chapterAudio.status,
        index: bookChapters.index,
        title: bookChapters.title,
      })
      .from(chapterAudio)
      .innerJoin(bookChapters, eq(bookChapters.id, chapterAudio.chapterId))
      .where(eq(chapterAudio.bookId, bookId))
      .orderBy(asc(bookChapters.index));
    if (rows.length === 0) throw new NotFoundException('The book has no audio');
    return {
      voice: rows[0]!.voice,
      chapters: rows.map(({ chapterId, index, title, status }) => ({ chapterId, index, title, status })),
    };
  }
}
```

`book-audio.controller.ts`: `@Controller('books/:id/audio') @UseGuards(AuthGuard)` med `@Get() get(@UserId() userId, @Param('id', BookIdPipe) id)` → `this.bookAudio.get(userId, id)`.

`book-audio.module.ts`: `imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.audio })]`, `controllers: [BookAudioController]`, `providers: [BookAudioService]`, `exports: [BookAudioService]`. Tilføj modulet i `app.module.ts`, og importér `BookAudioModule` i `SampleModule` og `VoiceModule`.

- [ ] **Trin 2: Webhooken**

I `SampleService.webhook`: fjern `status: 'ready'` fra opdateringen af `books` (sæt kun `paidAt`). Lad transaktionen returnere bogens id. Efter transaktionen, når en ordre blev betalt: `await this.bookAudio.start(bookId)`. Hvis ordren allerede var betalt (Stripe sender igen), slå ordren op på `stripeSessionId` med `isNotNull(orders.paidAt)` og kald `start` igen; den er idempotent og redder et kald, der fejlede efter transaktionen. Injicér `BookAudioService` i constructoren.

- [ ] **Trin 3: Stemmevalget**

`voice.service.ts`:
- Fjern `readyIfPaid` og dens kommentar.
- `chooseText(userId, bookId, input: ChooseStockVoice)`: sæt `{ readAloud: 'text', stockVoice: input.voice ?? 'ida' }`, og kald derefter `await this.bookAudio.start(bookId)` (den gør intet, hvis bogen ikke er betalt).
- `chooseOwn`: sæt `{ readAloud: 'voice', stockVoice: null }`, og kald `await this.bookAudio.start(bookId)`.
- Ret kommentarerne: en gavebog er betalt på forhånd, så oplæsningen starter her; en købt bog starter i webhooken.

`voice.controller.ts`: `chooseText` tager `@Body(new ZodValidationPipe(ChooseStockVoiceSchema)) input: ChooseStockVoice`.

- [ ] **Trin 4: Trinnet i `BooksService`**

I `BookState`: `audioTotal: number; audioReady: number;` (startværdi 0). I `states()`: en ekstra forespørgsel i `Promise.all`:

```ts
      this.db
        .select({
          bookId: chapterAudio.bookId,
          total: count(),
          ready: sql<number>`count(*) filter (where ${chapterAudio.status} = 'ready')`.mapWith(Number),
        })
        .from(chapterAudio)
        .where(inArray(chapterAudio.bookId, bookIds))
        .groupBy(chapterAudio.bookId),
```

og sæt `state.audioTotal`/`state.audioReady`. I `toBook` → `bookProgress({ …, audio: state.audioTotal > 0 ? { done: state.audioReady, total: state.audioTotal } : null })`.

- [ ] **Trin 5: Typecheck og tests**

Kør: `pnpm --filter @storvify/db --filter @storvify/shared build`, `pnpm --filter @storvify/api typecheck`, `pnpm --filter @storvify/api test`. Ret eksisterende tests, der mocker `SampleService`/`VoiceService`-constructoren, minimalt.

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 6: App – Ida/Mads i købsboksen og ventesiden

**Filer:**
- Opret: `apps/app/src/pages/book/voicing.tsx`
- Ændr: `packages/api-client/src/client.ts`, `packages/api-client/src/hooks.tsx`, `packages/api-client/src/query-keys.ts`, `apps/app/src/pages/book/sample.tsx`, `apps/app/src/lib/stages.ts`, `apps/app/src/router.tsx`, `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Bruger: `GET /books/:id/audio` → `BookAudio`; `POST /books/:id/voice/text` med `{ voice }`.
- Producerer: `api.books.audio(id)`, `useBookAudio(id)`, `useChooseTextOnly(id)` med `mutate(voice: StockVoice)`.

- [ ] **Trin 1: api-client**

`client.ts`: `chooseTextOnly: (id: string, voice: StockVoice): Promise<BookVoice> => request(BookVoiceSchema, \`/books/${id}/voice/text\`, { method: 'POST', body: JSON.stringify({ voice }) })` og `audio: (id: string): Promise<BookAudio> => request(BookAudioSchema, \`/books/${id}/audio\`)`. `query-keys.ts`: `audio: (id: string) => ['books', id, 'audio'] as const`. `hooks.tsx`: `useChooseTextOnly` får `mutationFn: (voice: StockVoice) => api.books.chooseTextOnly(id, voice)`, og

```ts
// Oplæsningen til ventesiden. Mens kapitler mangler, spørges der igen hvert 5. sekund.
export function useBookAudio(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.audio(id),
    queryFn: () => api.books.audio(id),
    refetchInterval: (query) =>
      query.state.data?.chapters.every((chapter) => chapter.status !== 'queued') ? false : 5000,
  });
}
```

- [ ] **Trin 2: Købsboksen**

I `sample.tsx`, `submit()`: send den valgte stemme med.

```ts
  function submit() {
    const done = {
      onSuccess: () =>
        gift
          ? navigate(`/books/${id}`)
          : checkout.mutate(undefined, { onSuccess: ({ url }) => window.location.assign(url) }),
    };
    if (voice === 'own') chooseOwn.mutate(undefined, done);
    else chooseStock.mutate(voice, done);
  }
```

Fjern `const choice = …`, hvis den ikke længere bruges.

- [ ] **Trin 3: Teksterne**

`da.json`:

```json
  "voicing.title.own": "Vi læser din bog op med din stemme",
  "voicing.title.ida": "Vi læser din bog op med Idas stemme",
  "voicing.title.mads": "Vi læser din bog op med Mads' stemme",
  "voicing.lead": "Det tager typisk 10-30 minutter. Du kan læse bogen imens. Siden opdaterer sig selv.",
  "voicing.chapter.ready": "Læst op",
  "voicing.chapter.waiting": "Venter",
  "voicing.read": "Læs bogen imens",
  "voicing.delayed": "Det tager længere end ventet. Vi er på sagen.",
```

`en.json`:

```json
  "voicing.title.own": "We're reading your book aloud in your voice",
  "voicing.title.ida": "We're reading your book aloud in Ida's voice",
  "voicing.title.mads": "We're reading your book aloud in Mads' voice",
  "voicing.lead": "It usually takes 10-30 minutes. You can read the book meanwhile. This page updates itself.",
  "voicing.chapter.ready": "Read aloud",
  "voicing.chapter.waiting": "Waiting",
  "voicing.read": "Read the book meanwhile",
  "voicing.delayed": "It's taking longer than expected. We're on it.",
```

- [ ] **Trin 4: Ventesiden `voicing.tsx`**

```tsx
import { useBook, useBookAudio } from '@storvify/api-client';
import { Link, Navigate, useParams } from 'react-router';
import { FlowPage } from '../../components/book/flow';
import { BookOpenIcon, CheckIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/stages';

// Bogen læses op (trinnet voicing, docs/STORY_FLOW.md): vores tur efter købet.
// Kapitlerne får et flueben, efterhånden som de er læst op, og teksten kan
// læses imens. Når alle er færdige, er bogen klar, og indgangen sender videre.
export function Voicing() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const book = useBook(id);
  const audio = useBookAudio(id);

  if (book.isPending || audio.isPending) return null;
  if (book.error) return <Navigate to="/" replace />;
  if (book.data.progress.stage !== 'voicing' || audio.error) {
    return <Navigate to={bookPath(book.data)} replace />;
  }
  const delayed = audio.data.chapters.some((chapter) => chapter.status === 'failed');

  return (
    <FlowPage book={book.data}>
      <section className="sv-step-in mt-2 flex flex-1 flex-col" aria-live="polite">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
          {t(`voicing.title.${audio.data.voice}`)}
        </h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t(delayed ? 'voicing.delayed' : 'voicing.lead')}
        </p>
        <ol className="mt-8 flex max-w-2xl flex-col gap-2">
          {audio.data.chapters.map((chapter) => (
            <li
              key={chapter.chapterId}
              className="flex items-center justify-between gap-4 rounded-xl border border-base-300 bg-base-200 px-4 py-3 text-[17px]"
            >
              <span>
                {chapter.index + 1}. {chapter.title}
              </span>
              {chapter.status === 'ready' ? (
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <CheckIcon className="size-4" />
                  {t('voicing.chapter.ready')}
                </span>
              ) : (
                <span className="flex items-center gap-2 text-sm sv-muted">
                  {chapter.status === 'queued' && <span className="loading loading-dots loading-xs" />}
                  {t('voicing.chapter.waiting')}
                </span>
              )}
            </li>
          ))}
        </ol>
        <Link
          to={`${bookPath(book.data)}/review`}
          className="btn btn-lg mt-8 self-start border-base-300 bg-base-100 text-lg font-medium"
        >
          <BookOpenIcon className="size-5" />
          {t('voicing.read')}
        </Link>
      </section>
    </FlowPage>
  );
}
```

Tjek, at `chapter.index` er 0-baseret (se hvordan `review.tsx` nummererer kapitler) og ret visningen af nummeret, så den matcher gennemlæsningen. Tjek, at `/books/:id/review` kan åbnes, når bogen er i trinnet `voicing` (siden "Bogen er klar" linker også dertil); ellers skal guarden dér tillade `voicing`.

Når alle kapitler er klar, skifter bogens trin til `ready`; `useBookAudio` stopper med at spørge, så invalidér bogen, når alle er `ready`:

```tsx
  const queryClient = useQueryClient();
  const allReady = audio.data?.chapters.every((chapter) => chapter.status === 'ready') ?? false;
  useEffect(() => {
    if (allReady) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [allReady, id, queryClient]);
```

(sæt det før de tidlige `return`s; importér `useQueryClient`, `queryKeys` og `useEffect`).

- [ ] **Trin 5: Rute og trin**

`stages.ts`: `voicing: (book) => \`${bookPath(book)}/voicing\`,`. `router.tsx`: `{ path: '/books/:id/voicing', element: <Voicing /> }` ved siden af `sample`.

- [ ] **Trin 6: Typecheck og build**

Kør: `pnpm --filter @storvify/db --filter @storvify/shared --filter @storvify/api-client build`, så `pnpm --filter @storvify/api-client typecheck`, `pnpm --filter @storvify/app typecheck` og `pnpm --filter @storvify/app build`.

- [ ] **Trin 7: Stop.** Ingen commit.

---

### Opgave 7: Docs

**Filer:**
- Ændr: `docs/DOMAIN.md`, `docs/STORY_FLOW.md`, `docs/BOOK_PIPELINE.md`, `docs/RETENTION.md`

- [ ] **Trin 1: `docs/DOMAIN.md`** – livscyklussen: efter betaling og stemmevalg læses bogen op (`voicing`), og den er klar bagefter. Hele bogen klones først efter købet; teaseren før købet er uændret. `read_aloud = text` betyder Ida eller Mads (`books.stock_voice`).
- [ ] **Trin 2: `docs/STORY_FLOW.md`** – under **Bygget**: ventesiden `/books/:id/voicing` (titel efter stemmen, kapitler med flueben, "Læs bogen imens", forsinkelse ved fejl); købsboksen sender Ida/Mads med (`POST /books/:id/voice/text` `{ voice }`). Tabellen over trin: `sample` 5 %, `voicing` 5 % (vores tur). "Bogen er klar" nås, når lyden er færdig. Afspilleren kommer senere.
- [ ] **Trin 3: `docs/BOOK_PIPELINE.md`, "Oplæsning"** – bygget: jobbet `book` (én klon, afsnit for afsnit med `previous_text`/`next_text`, ffmpeg pr. kapitel, `chapter_audio`), loftet over køen (`AUDIO_CONCURRENCY = 3`), oprydningsjobbet og lydens eget loft (forventet pris × 1,2); loftet på $15 gælder teksten.
- [ ] **Trin 4: `docs/RETENTION.md`** – ny række for kapitlernes lyd (`chapter_audio`, `book-audio`, lever så længe bogen findes, slettes ved purge) og klonens række (oprydningsjobbet er bygget).
- [ ] **Trin 5: Hele repoet** – kør `pnpm turbo run typecheck test build --concurrency=1` → alt består.
- [ ] **Trin 6: Stop.** Ingen commit. Mind udvikleren om at gennemgå og køre migrationen.
