# Udklip af stemmeprøven – implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: Brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at gennemføre planen opgave for opgave. Trinene bruger checkbokse (`- [ ]`).

**Mål:** Har brugeren givet samtykke 2, klipper workeren op til 120 sekunder ud af interviewets lydsvar og gemmer dem som stemmeprøve, så den guidede optagelse kun er reservevejen.

**Arkitektur:** Reglen for, hvilke svar der vælges, ligger som en ren funktion i `packages/shared`. En ny BullMQ-kø `voice-sample` (ét job pr. bruger) klipper og samler lyden med ffmpeg i workeren. API'et gemmer samtykket for sig og lægger job i køen. Appen spørger før mini-guiden og viser "Din stemme" i tre tilstande.

**Tech stack:** NestJS + BullMQ (api, worker), Drizzle, Supabase Storage, ffmpeg (ny i workerens image), React + TanStack Query (app), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-14-voice-sample-extraction-design.md`

## Globale regler

- **Ingen commits.** Claude committer og pusher aldrig (`PROJECT.md`). Hver opgave slutter med "stop", og udvikleren committer selv.
- Bliv på `main`. Ingen worktrees.
- Kommentarer og docs på dansk. UI-tekst kun i `apps/app/src/i18n/da.json` og `en.json`.
- Ingen nye env-nøgler.
- Logs og køjob indeholder kun id'er og tal, aldrig indhold.
- Én test pr. regel (`PROJECT.md`, "Tests"). Kode uden logik dækkes af typecheck og build.
- `VOICE_SAMPLE_TARGET_SECONDS = 120`, `MIN_VOICE_SAMPLE_SECONDS = 30` (findes).
- Job-id: `voice-sample-${userId}` (ingen kolon; BullMQ afviser `:` i egne id'er).
- Samtykkeskærmen: intet flueben på forhånd, ja og nej lige tydelige, ingen dårlig samvittighed (`docs/STORY_FLOW.md`, "Samtykke").

---

### Opgave 1: Shared – valget af svar, typer og kø

**Filer:**
- Ændr: `packages/shared/src/voice.ts`
- Ændr: `packages/shared/src/queues.ts`
- Opret: `packages/shared/src/voice.test.ts`

**Interfaces:**
- Producerer:
  - `VOICE_SAMPLE_TARGET_SECONDS: 120`
  - `interface SampleSource { id: string; durationMs: number }`
  - `pickSampleAnswers(answers: SampleSource[]): string[] | null`
  - `BookVoice` får `consented: boolean` og `extracting: boolean`
  - `SaveVoiceConsentSchema` / `type SaveVoiceConsent = { consentVersion: typeof VOICE_CONSENT_VERSION }`
  - `QUEUES.voiceSample = 'voice-sample'`
  - `VoiceSampleJobSchema` / `type VoiceSampleJob = { userId: string }`
  - `voiceSampleJobId(userId: string): string`
  - `VOICE_SAMPLE_JOB` (BullMQ-jobindstillinger)

- [ ] **Trin 1: Skriv de fejlende tests**

`packages/shared/src/voice.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { pickSampleAnswers } from './voice';

describe('pickSampleAnswers', () => {
  it('tager de længste svar først, indtil der er 120 sekunder', () => {
    const picked = pickSampleAnswers([
      { id: 'kort', durationMs: 20_000 },
      { id: 'lang', durationMs: 90_000 },
      { id: 'mellem', durationMs: 40_000 },
    ]);
    expect(picked).toEqual(['lang', 'mellem']);
  });

  it('vælger intet, når der er under 30 sekunder lyd', () => {
    expect(pickSampleAnswers([{ id: 'a', durationMs: 29_000 }])).toBeNull();
  });
});
```

- [ ] **Trin 2: Kør testene og se dem fejle**

Kør: `pnpm --filter @storvify/shared test -- voice`
Forventet: FAIL, `pickSampleAnswers` findes ikke.

- [ ] **Trin 3: Skriv koden i `voice.ts`**

Ret kommentaren øverst i filen, så den ikke længere siger, at kloningen ikke er bygget:

```ts
/**
 * Oplæsningen med brugerens egen stemme (docs/DOMAIN.md, "Samtykke" og
 * "Stemmen"). Brugeren giver samtykke 2 før mini-guiden eller på "Din stemme".
 * Stemmeprøven klippes ud af interviewets lydsvar, eller indtales guidet.
 */
```

Tilføj efter `MIN_VOICE_SAMPLE_SECONDS`:

```ts
/** Så meget lyd klippes ud af interviewet til stemmeprøven. */
export const VOICE_SAMPLE_TARGET_SECONDS = 120;

export interface SampleSource {
  id: string;
  durationMs: number;
}

/**
 * Hvilke lydsvar stemmeprøven klippes af: de længste først, indtil der er
 * VOICE_SAMPLE_TARGET_SECONDS. Null, når der samlet er under
 * MIN_VOICE_SAMPLE_SECONDS. Bruges af api'en ("er der nok lyd?") og workeren.
 */
export function pickSampleAnswers(answers: SampleSource[]): string[] | null {
  const sorted = [...answers].sort((a, b) => b.durationMs - a.durationMs);
  const picked: string[] = [];
  let total = 0;
  for (const answer of sorted) {
    if (total >= VOICE_SAMPLE_TARGET_SECONDS * 1000) break;
    picked.push(answer.id);
    total += answer.durationMs;
  }
  return total >= MIN_VOICE_SAMPLE_SECONDS * 1000 ? picked : null;
}
```

Udvid `BookVoiceSchema`:

```ts
export const BookVoiceSchema = z.object({
  // Brugerens valg for bogen, eller null før der er valgt.
  readAloud: ReadAloudSchema.nullable(),
  // Kontoen har givet samtykke 2.
  consented: z.boolean(),
  // Stemmeprøven klippes ud af interviewet lige nu.
  extracting: z.boolean(),
  // Brugerens gemte stemmeprøve, eller null. Stemmen hører til brugeren, ikke bogen.
  sample: z.object({ durationMs: z.number().int().min(0) }).nullable(),
});
```

Tilføj sidst i filen:

```ts
/** Samtykke 2 uden en optagelse; prøven klippes ud af interviewet. */
export const SaveVoiceConsentSchema = z.object({
  consentVersion: z.literal(VOICE_CONSENT_VERSION),
});
export type SaveVoiceConsent = z.infer<typeof SaveVoiceConsentSchema>;
```

- [ ] **Trin 4: Køen i `queues.ts`**

I `QUEUES`, efter `chapterRequests`:

```ts
  // Stemmeprøven klippes ud af interviewets lydsvar (docs/BOOK_PIPELINE.md, "Oplæsning").
  voiceSample: 'voice-sample',
```

Sidst i filen:

```ts
// Ét job pr. bruger: stemmen hører til brugeren, ikke bogen.
export const VoiceSampleJobSchema = z.object({
  userId: z.uuid(),
});
export type VoiceSampleJob = z.infer<typeof VoiceSampleJobSchema>;

/** Fast id, så der højst er ét udklip pr. bruger i køen. */
export function voiceSampleJobId(userId: string): string {
  return `voice-sample-${userId}`;
}

// Fjernes både ved succes og endelig fejl, så et nyt samtykke eller svar kan
// lægge jobbet i køen igen. Findes jobbet, er udklippet i gang.
export const VOICE_SAMPLE_JOB = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: true,
} as const;
```

- [ ] **Trin 5: Kør testene og typecheck**

Kør: `pnpm --filter @storvify/shared test -- voice` → PASS.
Kør: `pnpm --filter @storvify/shared typecheck` → ingen fejl.
(api og app fejler typecheck, til opgave 4 og 5 er lavet. Det er forventet.)

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 2: Worker – udklipsjobbet med ffmpeg

**Filer:**
- Opret: `apps/worker/src/voice-sample/ffmpeg.ts`
- Opret: `apps/worker/src/voice-sample/voice-sample.processor.ts`
- Opret: `apps/worker/src/voice-sample/voice-sample.module.ts`
- Ændr: `apps/worker/src/worker.module.ts`
- Ændr: `apps/worker/Dockerfile`

**Interfaces:**
- Bruger: `pickSampleAnswers`, `VOICE_SAMPLE_TARGET_SECONDS`, `VoiceSampleJobSchema`, `QUEUES.voiceSample`, `AUDIO_BUCKET`, `VOICE_SAMPLE_BUCKET` fra `@storvify/shared`.
- Producerer: `buildSample(inputs: string[], output: string, maxSeconds: number): Promise<void>`.

- [ ] **Trin 1: ffmpeg-hjælperen**

`apps/worker/src/voice-sample/ffmpeg.ts`:

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * Samler lydsvarene til én mp3: hvert svar gøres til mono 44,1 kHz (de kan
 * være webm, m4a og ogg), de sættes efter hinanden, skæres til maxSeconds,
 * og lydstyrken normaliseres, så stille og høje svar lyder ens for klonen.
 */
export async function buildSample(inputs: string[], output: string, maxSeconds: number) {
  const prepared = inputs
    .map((_, i) => `[${i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono[a${i}]`)
    .join(';');
  const joined = inputs.map((_, i) => `[a${i}]`).join('');
  const filter = `${prepared};${joined}concat=n=${inputs.length}:v=0:a=1,atrim=0:${maxSeconds},loudnorm[out]`;
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap((input) => ['-i', input]),
    '-filter_complex', filter,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}
```

- [ ] **Trin 2: Processoren**

`apps/worker/src/voice-sample/voice-sample.processor.ts`:

```ts
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { books, interviewMessages, interviewSessions, voices, type Db } from '@storvify/db';
import {
  AUDIO_BUCKET,
  pickSampleAnswers,
  QUEUES,
  VOICE_SAMPLE_BUCKET,
  VOICE_SAMPLE_TARGET_SECONDS,
  VoiceSampleJobSchema,
} from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import type { Job } from 'bullmq';
import { and, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { buildSample } from './ffmpeg';

/**
 * Klipper stemmeprøven ud af brugerens lydsvar (docs/DOMAIN.md, "Rå lyd"):
 * de længste svar fra alle brugerens bøger, højst 120 sekunder, til én mp3 i
 * voice-samples. Bagefter slettes den transskriberede rå lyd. Kun prøven går
 * senere til ElevenLabs, aldrig hele svar.
 */
@Processor(QUEUES.voiceSample)
export class VoiceSampleProcessor extends WorkerHost {
  private readonly logger = new Logger(VoiceSampleProcessor.name);
  private readonly storage = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage;

  constructor(@Inject(DB) private readonly db: Db) {
    super();
  }

  async process(job: Job): Promise<void> {
    const { userId } = VoiceSampleJobSchema.parse(job.data);
    const [voice] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, userId));
    // Intet samtykke, eller prøven findes allerede: intet at klippe.
    if (!voice || voice.samplePath) return;

    const answers = await this.liveAudio(userId);
    const picked = pickSampleAnswers(answers);
    if (!picked) return;
    const chosen = answers.filter((answer) => picked.includes(answer.id));
    const durationMs = Math.min(
      chosen.reduce((sum, answer) => sum + answer.durationMs, 0),
      VOICE_SAMPLE_TARGET_SECONDS * 1000,
    );

    const dir = await mkdtemp(join(tmpdir(), 'voice-sample-'));
    const path = `${userId}/${randomUUID()}.mp3`;
    try {
      const inputs: string[] = [];
      for (const answer of chosen) {
        const { data, error } = await this.storage.from(AUDIO_BUCKET).download(answer.audioPath);
        if (error) throw error;
        const file = join(dir, `${answer.id}-${answer.audioPath.split('/').pop()}`);
        await writeFile(file, Buffer.from(await data.arrayBuffer()));
        inputs.push(file);
      }
      const output = join(dir, 'sample.mp3');
      await buildSample(inputs, output, VOICE_SAMPLE_TARGET_SECONDS);
      const { error } = await this.storage
        .from(VOICE_SAMPLE_BUCKET)
        .upload(path, await readFile(output), { contentType: 'audio/mpeg' });
      if (error) throw error;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }

    // Kun hvis der stadig ingen prøve er: en guidet optagelse kan være nået først.
    const saved = await this.db
      .update(voices)
      .set({ samplePath: path, sampleDurationMs: durationMs })
      .where(and(eq(voices.userId, userId), isNull(voices.samplePath)))
      .returning({ userId: voices.userId });
    if (saved.length === 0) {
      await this.storage.from(VOICE_SAMPLE_BUCKET).remove([path]);
      return;
    }
    this.logger.log(`Cut a ${durationMs} ms voice sample for user ${userId}`);

    await this.deleteTranscribedAudio(answers);
  }

  // Lydsvar, der stadig ligger i Storage, fra alle brugerens bøger.
  private async liveAudio(userId: string) {
    const rows = await this.db
      .select({
        id: interviewMessages.id,
        audioPath: interviewMessages.audioPath,
        durationMs: interviewMessages.audioDurationMs,
        transcribed: sql<boolean>`${interviewMessages.content} is not null`,
      })
      .from(interviewMessages)
      .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
      .innerJoin(books, eq(books.id, interviewSessions.bookId))
      .where(
        and(
          eq(books.creatorId, userId),
          isNotNull(interviewMessages.audioPath),
          isNull(interviewMessages.audioDeletedAt),
        ),
      );
    return rows.flatMap((row) =>
      row.audioPath
        ? [{ id: row.id, audioPath: row.audioPath, durationMs: row.durationMs ?? 0, transcribed: row.transcribed }]
        : [],
    );
  }

  // Svar, der ikke er transskriberet endnu, bliver liggende; transskriptionen
  // sletter dem bagefter, fordi brugeren nu har en prøve.
  private async deleteTranscribedAudio(answers: { id: string; audioPath: string; transcribed: boolean }[]) {
    const done = answers.filter((answer) => answer.transcribed);
    if (done.length === 0) return;
    const { error } = await this.storage.from(AUDIO_BUCKET).remove(done.map((answer) => answer.audioPath));
    if (error) throw error;
    await this.db
      .update(interviewMessages)
      .set({ audioDeletedAt: new Date() })
      .where(inArray(interviewMessages.id, done.map((answer) => answer.id)));
  }
}
```

Fejler sletningen til sidst, prøver BullMQ jobbet igen. Det stopper så i første trin, fordi prøven findes, og 7-dages-oprydningen tager lyden. Det er acceptabelt.

- [ ] **Trin 3: Modulet og registrering**

`apps/worker/src/voice-sample/voice-sample.module.ts`:

```ts
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '@storvify/shared';
import { VoiceSampleProcessor } from './voice-sample.processor';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUES.voiceSample })],
  providers: [VoiceSampleProcessor],
})
export class VoiceSampleModule {}
```

I `apps/worker/src/worker.module.ts`: importér `VoiceSampleModule` fra `./voice-sample/voice-sample.module` og tilføj det til `imports` efter `RequestsModule`.

- [ ] **Trin 4: ffmpeg i Docker-imaget**

I `apps/worker/Dockerfile`, i runtime-trinnet, før `USER node`:

```dockerfile
# Stemmeprøven klippes ud af lydsvarene med ffmpeg (voice-sample).
RUN apk add --no-cache ffmpeg
```

- [ ] **Trin 5: Typecheck og build**

Kør: `pnpm --filter @storvify/worker typecheck` → ingen fejl.
Kør: `pnpm --filter @storvify/worker build` → bygger.

- [ ] **Trin 6: Kør ffmpeg-filteret på rigtige filer**

Kræver `brew install ffmpeg`. Optag to korte filer i hvert sit format (fx en webm fra appen og en m4a fra telefonen), og kør i scratchpad:

```bash
ffmpeg -hide_banner -loglevel error -y -i a.webm -i b.m4a -filter_complex "[0:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono[a0];[1:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono[a1];[a0][a1]concat=n=2:v=0:a=1,atrim=0:120,loudnorm[out]" -map "[out]" -c:a libmp3lame -b:a 128k sample.mp3
```

Forventet: `sample.mp3` findes og afspiller begge optagelser efter hinanden.

- [ ] **Trin 7: Stop.** Ingen commit.

---

### Opgave 3: Transskriptionen sletter lyd eller starter udklippet

**Filer:**
- Ændr: `apps/worker/src/transcription/transcription.processor.ts`
- Ændr: `apps/worker/src/transcription/transcription.module.ts`

**Interfaces:**
- Bruger: `QUEUES.voiceSample`, `VoiceSampleJob`, `voiceSampleJobId`, `VOICE_SAMPLE_JOB` fra opgave 1.

- [ ] **Trin 1: Registrér køen i modulet**

```ts
imports: [
  BullModule.registerQueue({ name: QUEUES.transcription }, { name: QUEUES.voiceSample }),
],
```

- [ ] **Trin 2: Ret processoren**

Ret klassens kommentar:

```ts
/**
 * Transskriberer ét lydsvar med ElevenLabs Scribe og gemmer teksten uændret i
 * content (docs/BOOK_PIPELINE.md, fase 1). Har bogens skaber en stemmeprøve,
 * slettes den rå lyd straks. Har de samtykke uden en prøve, lægges udklippet
 * i køen. Ellers bliver lyden liggende til 7-dages-oprydningen, så et senere
 * ja kan bruge den (docs/DOMAIN.md, "Rå lyd").
 */
```

Tilføj imports: `InjectQueue` fra `@nestjs/bullmq`, `voices` fra `@storvify/db`, `QUEUES`, `voiceSampleJobId`, `VOICE_SAMPLE_JOB`, `type VoiceSampleJob` fra `@storvify/shared`, `type Queue` fra `bullmq`.

Constructor:

```ts
constructor(
  @Inject(DB) private readonly db: Db,
  @InjectQueue(QUEUES.voiceSample) private readonly voiceSample: Queue<VoiceSampleJob>,
) {
  super();
}
```

Tilføj `creatorId: books.creatorId` i det første `select`.

Efter `insert(aiUsage)` og loglinjen:

```ts
    const [owner] = await this.db
      .select({ samplePath: voices.samplePath })
      .from(voices)
      .where(eq(voices.userId, message.creatorId));
    if (owner?.samplePath) {
      const { error: removeError } = await this.audio.remove([message.audioPath]);
      if (removeError) throw removeError;
      await this.db
        .update(interviewMessages)
        .set({ audioDeletedAt: new Date() })
        .where(eq(interviewMessages.id, messageId));
    } else if (owner) {
      // Jobbet tjekker selv, om der er lyd nok.
      await this.voiceSample.add(
        'extract',
        { userId: message.creatorId },
        { ...VOICE_SAMPLE_JOB, jobId: voiceSampleJobId(message.creatorId) },
      );
    }
```

Bemærk: Kører jobbet igen efter en fejl i sletningen, stopper det ved `content !== null` og sletter ikke. Så tager 7-dages-oprydningen filen. Det er acceptabelt.

- [ ] **Trin 3: Typecheck**

Kør: `pnpm --filter @storvify/worker typecheck` → ingen fejl.

- [ ] **Trin 4: Stop.** Ingen commit.

---

### Opgave 4: API – samtykke, egen stemme og status

**Filer:**
- Ændr: `apps/api/src/voice/voice.service.ts`
- Ændr: `apps/api/src/voice/voice.controller.ts`
- Ændr: `apps/api/src/voice/voice.module.ts`

**Interfaces:**
- Bruger: `pickSampleAnswers`, `SaveVoiceConsentSchema`, `SaveVoiceConsent`, `QUEUES.voiceSample`, `VoiceSampleJob`, `voiceSampleJobId`, `VOICE_SAMPLE_JOB`.
- Producerer: `POST /books/:id/voice/consent` (body `{ consentVersion }`) → `BookVoice`; `POST /books/:id/voice/own` → `BookVoice`; `GET /books/:id/voice` med `consented` og `extracting`.

- [ ] **Trin 1: Modulet**

```ts
import { BullModule } from '@nestjs/bullmq';
import { QUEUES } from '@storvify/shared';
...
  imports: [BooksModule, BullModule.registerQueue({ name: QUEUES.voiceSample })],
```

- [ ] **Trin 2: Servicen**

Ret klassekommentaren til:

```ts
/**
 * Oplæsningen (docs/STORY_FLOW.md, "Din stemme"). Samtykke 2 kan gives før
 * mini-guiden eller på "Din stemme". Med samtykket klippes stemmeprøven ud af
 * interviewets lydsvar i workeren (voice-sample), eller brugeren indtaler den
 * guidet. Kloningen sker i lydjobbet.
 */
```

Imports: tilføj `InjectQueue` fra `@nestjs/bullmq`, `interviewMessages`, `interviewSessions` fra `@storvify/db`, `pickSampleAnswers`, `QUEUES`, `voiceSampleJobId`, `VOICE_SAMPLE_JOB`, `type SaveVoiceConsent`, `type VoiceSampleJob` fra `@storvify/shared`, `type Queue` fra `bullmq`, og `and`, `isNotNull`, `isNull` fra `drizzle-orm`.

Constructor:

```ts
constructor(
  @Inject(DB) private readonly db: Db,
  private readonly books: BooksService,
  @InjectQueue(QUEUES.voiceSample) private readonly voiceSample: Queue<VoiceSampleJob>,
) {}
```

Erstat `get`:

```ts
async get(userId: string, bookId: string): Promise<BookVoice> {
  await this.books.get(userId, bookId);
  const [book] = await this.db
    .select({ readAloud: books.readAloud })
    .from(books)
    .where(eq(books.id, bookId));
  const [voice] = await this.db
    .select({ samplePath: voices.samplePath, durationMs: voices.sampleDurationMs })
    .from(voices)
    .where(eq(voices.userId, userId));
  // Jobbet fjernes ved succes og endelig fejl, så findes det, er det i gang.
  const job = await this.voiceSample.getJob(voiceSampleJobId(userId));
  return {
    readAloud: book?.readAloud ?? null,
    consented: voice !== undefined,
    extracting: job !== undefined,
    sample: voice?.samplePath ? { durationMs: voice.durationMs ?? 0 } : null,
  };
}
```

Tilføj efter `chooseText`:

```ts
// Samtykke 2 uden en optagelse (før mini-guiden eller på "Din stemme"). Et
// samtykke, der findes, ændres ikke. Er der lyd nok, klippes prøven ud.
async consent(userId: string, bookId: string, input: SaveVoiceConsent): Promise<BookVoice> {
  await this.books.get(userId, bookId);
  await this.db
    .insert(voices)
    .values({ userId, consentAt: new Date(), consentVersion: input.consentVersion })
    .onConflictDoNothing({ target: voices.userId });
  const [voice] = await this.db
    .select({ samplePath: voices.samplePath })
    .from(voices)
    .where(eq(voices.userId, userId));
  if (!voice?.samplePath && (await this.hasEnoughAudio(userId))) {
    await this.voiceSample.add(
      'extract',
      { userId },
      { ...VOICE_SAMPLE_JOB, jobId: voiceSampleJobId(userId) },
    );
  }
  return this.get(userId, bookId);
}

// Egen stemme med den prøve, der findes. Som saveSample, bare uden optagelse.
async chooseOwn(userId: string, bookId: string): Promise<BookVoice> {
  await this.inVoiceStep(userId, bookId);
  const [voice] = await this.db
    .select({ samplePath: voices.samplePath })
    .from(voices)
    .where(eq(voices.userId, userId));
  if (!voice?.samplePath) throw new ConflictException('There is no voice sample');
  await this.db
    .update(books)
    .set({ readAloud: 'voice', status: readyIfPaid })
    .where(eq(books.id, bookId));
  return this.get(userId, bookId);
}

// Samme regel som workeren: lydsvar, der stadig ligger i Storage, fra alle
// brugerens bøger.
private async hasEnoughAudio(userId: string): Promise<boolean> {
  const answers = await this.db
    .select({ id: interviewMessages.id, durationMs: interviewMessages.audioDurationMs })
    .from(interviewMessages)
    .innerJoin(interviewSessions, eq(interviewSessions.id, interviewMessages.sessionId))
    .innerJoin(books, eq(books.id, interviewSessions.bookId))
    .where(
      and(
        eq(books.creatorId, userId),
        isNotNull(interviewMessages.audioPath),
        isNull(interviewMessages.audioDeletedAt),
      ),
    );
  return (
    pickSampleAnswers(answers.map((a) => ({ id: a.id, durationMs: a.durationMs ?? 0 }))) !== null
  );
}
```

- [ ] **Trin 3: Controlleren**

Tilføj imports `SaveVoiceConsentSchema`, `type SaveVoiceConsent`. Tilføj efter `chooseText`:

```ts
@Post('consent')
consent(
  @UserId() userId: string,
  @Param('id', BookIdPipe) id: string,
  @Body(new ZodValidationPipe(SaveVoiceConsentSchema)) input: SaveVoiceConsent,
): Promise<BookVoice> {
  return this.voice.consent(userId, id, input);
}

@Post('own')
chooseOwn(@UserId() userId: string, @Param('id', BookIdPipe) id: string): Promise<BookVoice> {
  return this.voice.chooseOwn(userId, id);
}
```

- [ ] **Trin 4: Typecheck og tests**

Kør: `pnpm --filter @storvify/api typecheck` → ingen fejl.
Kør: `pnpm --filter @storvify/api test` → de tests, der findes, består stadig.

- [ ] **Trin 5: Stop.** Ingen commit.

---

### Opgave 5: api-client – samtykke, egen stemme og ventetid

**Filer:**
- Ændr: `packages/api-client/src/client.ts`
- Ændr: `packages/api-client/src/hooks.tsx`

**Interfaces:**
- Producerer: `api.books.giveVoiceConsent(id, input: SaveVoiceConsent): Promise<BookVoice>`, `api.books.chooseOwnVoice(id): Promise<BookVoice>`, `useGiveVoiceConsent(id)`, `useChooseOwnVoice(id)`. `useBookVoice` spørger igen hvert 3. sekund, mens `extracting` er sand.

- [ ] **Trin 1: Klienten**

Importér `type SaveVoiceConsent` i `client.ts`. Efter `chooseTextOnly`:

```ts
      giveVoiceConsent: (id: string, input: SaveVoiceConsent): Promise<BookVoice> =>
        request(BookVoiceSchema, `/books/${id}/voice/consent`, {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      chooseOwnVoice: (id: string): Promise<BookVoice> =>
        request(BookVoiceSchema, `/books/${id}/voice/own`, { method: 'POST' }),
```

- [ ] **Trin 2: Hooks**

Importér `SaveVoiceConsent` i `hooks.tsx`. Erstat `useBookVoice`:

```ts
// Bogens oplæsning: brugerens valg og stemmeprøve. Mens prøven klippes ud af
// interviewet, spørges der igen hvert 3. sekund.
export function useBookVoice(id: string) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.books.voice(id),
    queryFn: () => api.books.voice(id),
    refetchInterval: (query) => (query.state.data?.extracting ? 3000 : false),
  });
}
```

Efter `useChooseTextOnly`:

```ts
// Samtykket ændrer ikke bogens trin, så kun stemmen opdateres.
export function useGiveVoiceConsent(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveVoiceConsent) => api.books.giveVoiceConsent(id, input),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.books.voice(id), data),
  });
}

// Valget ændrer bogens trin, så hele bogen genhentes.
export function useChooseOwnVoice(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.books.chooseOwnVoice(id),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.books.voice(id), data);
      return queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    },
  });
}
```

Eksportér de nye hooks, hvis `index.ts` lister dem enkeltvis (ellers dækker `export *`).

- [ ] **Trin 3: Typecheck**

Kør: `pnpm --filter @storvify/api-client typecheck` → ingen fejl.

- [ ] **Trin 4: Stop.** Ingen commit.

---

### Opgave 6: App – spørgsmålet før mini-guiden

**Filer:**
- Opret: `apps/app/src/components/book/voice-consent-dialog.tsx`
- Ændr: `apps/app/src/pages/book/interview.tsx` (effekten om guiden, ca. linje 130-138, og render ca. linje 530)
- Ændr: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Bruger: `useBookVoice`, `useGiveVoiceConsent` (opgave 5), `VOICE_CONSENT_VERSION`, `guideSeen()` fra `interview-guide.tsx`.
- Producerer: `VoiceConsentDialog({ bookId, open, onDone })`, `voiceAsked(bookId): boolean`.

- [ ] **Trin 1: Teksterne**

`da.json` (ved de andre `voice.*`-nøgler):

```json
  "voiceConsent.title": "Skal bogen læses op med din stemme?",
  "voiceConsent.text": "Mens du fortæller, lærer vi din stemme at kende. Så kan familien høre bogen fortalt af dig, når den er færdig.",
  "voiceConsent.yes": "Ja, brug min stemme",
  "voiceConsent.no": "Nej tak",
  "voiceConsent.later": "Du kan også sige ja senere, når bogen er skrevet.",
```

`en.json`:

```json
  "voiceConsent.title": "Should your book be read aloud in your voice?",
  "voiceConsent.text": "While you tell your story, we get to know your voice. Then your family can hear the book told by you when it is finished.",
  "voiceConsent.yes": "Yes, use my voice",
  "voiceConsent.no": "No thanks",
  "voiceConsent.later": "You can also say yes later, once the book is written.",
```

Skærmen viser også de eksisterende `voice.point.own`, `voice.point.delete`, `voice.point.withdraw` og `voice.consent`, så samtykket er det samme som på "Din stemme". En jurist skal læse teksterne, før de går live.

- [ ] **Trin 2: Dialogen**

`apps/app/src/components/book/voice-consent-dialog.tsx`:

```tsx
import { useGiveVoiceConsent } from '@storvify/api-client';
import { VOICE_CONSENT_VERSION } from '@storvify/shared';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';
import { CheckIcon } from '../icons';

const ASKED_KEY = (bookId: string) => `storvify.voiceAsked.${bookId}`;

// Er spørgsmålet besvaret for bogen på denne enhed, vises det ikke igen ved en
// genindlæsning. Lageret kan være spærret (privat vindue); så vises det igen.
export function voiceAsked(bookId: string) {
  try {
    return localStorage.getItem(ASKED_KEY(bookId)) === '1';
  } catch {
    return false;
  }
}

function markVoiceAsked(bookId: string) {
  try {
    localStorage.setItem(ASKED_KEY(bookId), '1');
  } catch {
    // Intet gemt; spørgsmålet kan komme igen.
  }
}

// Første gang samtykke 2 spørges om: før mini-guiden, når kontoen ikke har
// sagt ja (docs/STORY_FLOW.md, "Samtykke"). Ja og nej har samme vægt, og der
// er intet flueben på forhånd. Et nej gemmes ikke; spørgsmålet kommer igen på
// "Din stemme".
export function VoiceConsentDialog({
  bookId,
  open,
  onDone,
}: {
  bookId: string;
  open: boolean;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const consent = useGiveVoiceConsent(bookId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function finish() {
    markVoiceAsked(bookId);
    onDone();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="voice-consent-title"
      onClose={() => open && finish()}
    >
      <div className="modal-box flex max-h-[90dvh] flex-col gap-0 bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8">
        <h2 id="voice-consent-title" className="sv-display text-[28px] leading-tight">
          {t('voiceConsent.title')}
        </h2>
        <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('voiceConsent.text')}</p>
        <ul className="mt-5 flex flex-col gap-3 text-base leading-snug">
          {(['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const).map(
            (key) => (
              <li key={key} className="flex gap-3">
                <CheckIcon className="mt-0.5 size-5 shrink-0" />
                {t(key)}
              </li>
            ),
          )}
        </ul>
        <p className="mt-5 rounded-xl border border-base-300 bg-base-200 p-4 text-base leading-relaxed">
          {t('voice.consent')}
        </p>
        <p className="mt-3 text-sm sv-muted">{t('voiceConsent.later')}</p>
        {consent.isError && <FormError>{t('voice.error')}</FormError>}

        {/* Ja og nej har samme størrelse; nej er ikke gemt væk. */}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={finish}
            disabled={consent.isPending}
            className="btn btn-lg flex-1 border-base-300 bg-base-100 text-lg font-medium"
          >
            {t('voiceConsent.no')}
          </button>
          <button
            type="button"
            onClick={() =>
              consent.mutate({ consentVersion: VOICE_CONSENT_VERSION }, { onSuccess: finish })
            }
            disabled={consent.isPending}
            className="btn btn-primary btn-lg flex-1 text-lg font-medium"
          >
            {consent.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('voiceConsent.yes')}
          </button>
        </div>
      </div>
    </dialog>
  );
}
```

Tjek, at `FormError` og `CheckIcon` importeres fra de stier, `voice.tsx` bruger. Ret stierne, hvis de er anderledes set fra `components/book`.

- [ ] **Trin 3: Interviewsiden**

I komponenten i `interview.tsx`, der har effekten `guideShown`: hent stemmen og vis spørgsmålet før guiden. Bogens id hedder `id` dér (den bruges allerede i `useSaveAudioAnswer(id)`).

```tsx
  const voice = useBookVoice(id);
  const [askVoice, setAskVoice] = useState(false);

  // Første gang man skal fortælle (endnu ingen svar): uden samtykke 2 spørges
  // der om stemmen først, og så kommer mini-guiden, hvis den ikke er set på
  // enheden. Ref'en holder det til én gang pr. besøg: setParams skifter
  // identitet ved hvert skift i URL'en.
  const guideShown = useRef(false);
  useEffect(() => {
    if (guideShown.current || answerCount > 0 || !voice.data) return;
    guideShown.current = true;
    if (!voice.data.consented && !voiceAsked(id)) setAskVoice(true);
    else if (!guideSeen()) setParams({ guide: '1' }, { replace: true });
  }, [answerCount, setParams, voice.data, id]);

  function voiceAnswered() {
    setAskVoice(false);
    if (!guideSeen()) setParams({ guide: '1' }, { replace: true });
  }
```

Erstat den gamle effekt med denne. Importér `useBookVoice` fra `@storvify/api-client`, `useState` fra `react` (hvis den ikke er importeret), og `VoiceConsentDialog`, `voiceAsked` fra `../../components/book/voice-consent-dialog`. Ved siden af `<InterviewGuide />`:

```tsx
      <VoiceConsentDialog bookId={id} open={askVoice} onDone={voiceAnswered} />
```

Fejler `useBookVoice`, er `voice.data` undefined, og intet åbner. Det er acceptabelt: brugeren bliver spurgt på "Din stemme".

- [ ] **Trin 4: Typecheck og build**

Kør: `pnpm --filter @storvify/app typecheck` → ingen fejl.
Kør: `pnpm --filter @storvify/app build` → bygger.

- [ ] **Trin 5: Se det i browseren**

Start appen og api'en lokalt, opret en ny bog med en konto uden samtykke, og gå til interviewet. Forventet:
- Spørgsmålet åbner først, og "Nej tak" går videre til mini-guiden (eller direkte til interviewet, hvis guiden er set).
- Genindlæsning viser ikke spørgsmålet igen.
- "Ja" opretter en række i `voices` med `sample_path` null.
- En ny bog med samme konto viser ikke spørgsmålet.

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 7: App – "Din stemme" i tre tilstande

**Filer:**
- Ændr: `apps/app/src/pages/book/voice.tsx`
- Ændr: `apps/app/src/i18n/da.json`, `apps/app/src/i18n/en.json`

**Interfaces:**
- Bruger: `useBookVoice`, `useGiveVoiceConsent`, `useChooseOwnVoice` (opgave 5), `BookVoice`.

- [ ] **Trin 1: Teksterne**

`da.json`:

```json
  "voice.readyTitle": "Din stemme er klar",
  "voice.readyLead": "Vi har lært din stemme at kende ud fra det, du fortalte. Bogen kan læses op med den.",
  "voice.useOwn": "Brug min stemme",
  "voice.preparingTitle": "Vi gør din stemme klar",
  "voice.preparingLead": "Vi finder de bedste minutter af det, du har fortalt. Det tager et øjeblik.",
```

`en.json`:

```json
  "voice.readyTitle": "Your voice is ready",
  "voice.readyLead": "We got to know your voice from what you told us. The book can be read aloud with it.",
  "voice.useOwn": "Use my voice",
  "voice.preparingTitle": "We are getting your voice ready",
  "voice.preparingLead": "We are finding the best minutes of what you told us. It only takes a moment.",
```

- [ ] **Trin 2: Valget af tilstand**

I `voice.tsx`: importér `useChooseOwnVoice`, `useGiveVoiceConsent` fra `@storvify/api-client` og `type BookVoice` fra `@storvify/shared`. Send stemmen videre fra `Voice`:

```tsx
  return (
    <FlowPage book={book}>
      <Choose book={book} voice={voice.data} />
    </FlowPage>
  );
```

Erstat `Choose`:

```tsx
// Tre tilstande (docs/STORY_FLOW.md, "Din stemme"): prøven klippes ud lige
// nu, prøven findes, eller brugeren tilbydes stemmen og indtaler guidet.
function Choose({ book, voice }: { book: Book; voice: BookVoice }) {
  const [step, setStep] = useState<'offer' | 'record'>('offer');
  if (voice.extracting) return <Preparing />;
  if (voice.consented && voice.sample) return <Ready book={book} />;
  return step === 'offer' ? (
    <Offer book={book} voice={voice} onAccept={() => setStep('record')} />
  ) : (
    <Record book={book} onBack={() => setStep('offer')} />
  );
}

function Preparing() {
  const { t } = useI18n();
  return (
    <section className="sv-step-in mt-2 flex flex-1 flex-col" aria-live="polite">
      <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
        {t('voice.preparingTitle')}
      </h1>
      <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
        {t('voice.preparingLead')}
      </p>
      <span className="loading loading-dots loading-lg mt-8" />
    </section>
  );
}

function Ready({ book }: { book: Book }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const own = useChooseOwnVoice(book.id);
  const textOnly = useChooseTextOnly(book.id);
  const done = { onSuccess: () => navigate(bookPath(book)) };
  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">
          {t('voice.readyTitle')}
        </h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('voice.readyLead')}
        </p>
      </section>
      <FlowFooter
        note={t('voice.footerNote')}
        error={(own.isError || textOnly.isError) && <FormError>{t('voice.error')}</FormError>}
      >
        <div className="flex flex-col-reverse gap-2 lg:flex-row lg:gap-3">
          <button
            type="button"
            onClick={() => textOnly.mutate(undefined, done)}
            disabled={own.isPending || textOnly.isPending}
            className="btn btn-lg w-full border-base-300 bg-base-100 text-lg font-medium lg:w-auto lg:px-8"
          >
            {t('voice.textOnly')}
          </button>
          <button
            type="button"
            onClick={() => own.mutate(undefined, done)}
            disabled={own.isPending || textOnly.isPending}
            className={FLOW_BUTTON}
          >
            {t('voice.useOwn')}
          </button>
        </div>
      </FlowFooter>
    </>
  );
}
```

- [ ] **Trin 3: Tilbuddet uden flueben, når samtykket findes**

I `Offer`: tag `voice: BookVoice` som prop, og tilføj `const consent = useGiveVoiceConsent(book.id);`. Vis kun `<label>` med fluebenet, når `!voice.consented`. Erstat start-knappen:

```tsx
          <button
            type="button"
            onClick={() => {
              if (voice.consented) return onAccept();
              // Siger extracting ja, skifter Choose til ventesiden af sig selv.
              consent.mutate(
                { consentVersion: VOICE_CONSENT_VERSION },
                { onSuccess: (data) => !data.extracting && onAccept() },
              );
            }}
            disabled={(!voice.consented && !checked) || consent.isPending}
            className={FLOW_BUTTON}
          >
```

Omdøb den lokale state `consent`/`setConsent` til `checked`/`setChecked`, så den ikke kolliderer med mutationen. Udvid fejlen i `FlowFooter` til `(textOnly.isError || consent.isError) && ...`.

Bemærk: `saveSample` gemmer stadig samtykket igen med den guidede optagelse. Det er uændret og ufarligt.

- [ ] **Trin 4: Typecheck og build**

Kør: `pnpm --filter @storvify/app typecheck` og `pnpm --filter @storvify/app build` → ingen fejl.

- [ ] **Trin 5: Hele vejen lokalt**

Kræver `brew install ffmpeg` og at api, worker, Redis og Supabase kører lokalt.

1. Konto uden samtykke, ny bog: sig ja før mini-guiden. Indtal 2-3 svar på tilsammen over 30 sekunder.
   Forventet: når svarene er transskriberet, har `voices.sample_path` en sti, mp3'en findes i `voice-samples`, de transskriberede svar har `audio_deleted_at`, og filerne er væk fra `audio`.
2. Indtal endnu et svar. Forventet: lyden slettes lige efter transskriptionen.
3. Konto nr. 2: sig nej, indtal svar, kom frem til "Din stemme" inden for 7 dage (sæt evt. bogen frem med `pnpm --filter @storvify/worker seed:interview` eller direkte i databasen), og sæt fluebenet.
   Forventet: "Vi gør din stemme klar", derefter "Din stemme er klar". "Brug min stemme" går videre til smagsprøven, og teaseren med egen stemme virker.
4. Samme som 3, men uden lydsvar tilbage. Forventet: fluebenet fører direkte til den guidede optagelse.

- [ ] **Trin 6: Stop.** Ingen commit.

---

### Opgave 8: Docs

**Filer:**
- Ændr: `docs/STORY_FLOW.md`, `docs/DOMAIN.md`, `docs/BOOK_PIPELINE.md`, `docs/RETENTION.md`, `docs/DEPLOYMENT.md`

- [ ] **Trin 1: `docs/STORY_FLOW.md`**
  - Under **Bygget**, i punktet om opsætningen: "samtykket til stemmekloning gives midt i interviewet" bliver til "samtykket til stemmekloning spørges om før mini-guiden".
  - Under `/books/:id/voice`: beskriv de tre tilstande (klippes ud, klar, tilbud + guidet optagelse) og endpoints `POST /books/:id/voice/consent` og `POST /books/:id/voice/own`.
  - Under **Samtykke**: tabellens "Hvornår" for samtykke 2 bliver "Før mini-guiden, ellers på 'Din stemme'". Skærm 3 får spørgsmålet (ja gemmes på kontoen, nej gemmes ikke og huskes pr. bog på enheden). Skærm 5 (kortet midt i interviewet) udgår. Reglen "spørge om stemmen andre steder end på skærm 5 og 6" bliver "skærm 3 og 6".

- [ ] **Trin 2: `docs/DOMAIN.md`**
  - "Rå lyd": rå lyd slettes straks efter transskription, når brugeren har en stemmeprøve. Uden en prøve ligger den til 7-dages-oprydningen, også efter et nej, så et sent ja kan bruge den.
  - **Bygget**-afsnittet under "Rå lyd": udklip og sletning lige efter brug er bygget. Kloningen sker stadig kun i lydjobbet.
  - Samtykke 2 gives "før mini-guiden eller på 'Din stemme'".

- [ ] **Trin 3: `docs/BOOK_PIPELINE.md`**
  - I "Svarene" (ca. linje 236-242): erstat "Lyden bliver liggende, til udklipningen af stemmeprøven er bygget" med kort tekst om køen `voice-sample`: længste svar først, højst 120 sekunder, ffmpeg, mp3 i `voice-samples`, og sletning af transskriberet lyd.
  - Under "Oplæsning (plan)", **Bygget**: stemmeprøven kan nu komme fra interviewet.

- [ ] **Trin 4: `docs/RETENTION.md`**
  - Rækken "Rå lyd": "Lever til" = "Transskriberet, når brugeren har en stemmeprøve. Ellers senest 7 dage". "Slettes af" = "Udklipsjobbet og transskriptionen; retention-jobbet hver time". "Bygget" = "Ja".
  - Rækken "Stemmeprøve (1-2 min)": "Hvor" tilføjer "klippet ud af lydsvarene (højst 120 sek.) eller guidet optagelse".
  - Rækken "ElevenLabs" i tredjepartstabellen: "stemmeprøve (højst 120 sek., aldrig hele svar)".

- [ ] **Trin 5: `docs/DEPLOYMENT.md`**
  Tilføj under workeren: imaget installerer ffmpeg (`apk add --no-cache ffmpeg`). Lokalt kræver udklippet `brew install ffmpeg`.

- [ ] **Trin 6: Hele repoet**

Kør: `pnpm turbo run typecheck test build` → alt består.

- [ ] **Trin 7: Stop.** Ingen commit. Mind udvikleren om at committe og rette issue #18.
