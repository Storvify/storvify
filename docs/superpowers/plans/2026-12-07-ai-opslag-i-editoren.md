# Lav et opslag med AI i editoren – implementeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Nyt opslag" kan lave et opslag med AI ud fra en idé (fritekst eller fra Idébanken), og vi vælger selv dato og tid med et forslag til næste ledige tidsrum.

**Architecture:** Admin kalder api'en, der lægger jobbet `GENERATE_SINGLE_DRAFT` i `social-drafts`-køen. Workeren genbruger ugens pipeline (tre bud, Jev, fotobibliotek, Flux, render) til ét opslag og returnerer resultatet som jobbets returværdi uden at indsætte noget. Editoren spørger api'en hvert 3. sekund, fylder sig selv ud, og opslaget gemmes som i dag via `saveGroup`, nu med `ideaId`, `photoId` og `uneditedMediaUrl`.

**Tech Stack:** pnpm/turbo, NestJS + BullMQ (api, worker), Drizzle, zod i `packages/shared`, React + TanStack Query i `apps/admin`, vitest (+ PGlite i api).

**Spec:** `docs/superpowers/specs/2026-12-07-ai-opslag-i-editoren-design.md`

## Global Constraints

- Claude committer og pusher aldrig (PROJECT.md). Hver opgave slutter uden commit.
- Bliv på `main`. Ingen worktrees, ingen stash.
- Ingen kald, der koster penge (Claude, Jev, Flux), uden udviklerens ja. Workerens nye job køres ikke mod rigtige API'er i planen.
- Ingen migration: planen ændrer intet skema (`posts.ideaId`, `posts.photoId`, `posts.uneditedMediaUrl` findes).
- Tekst er dansk: kommentarer og docs på dansk. UI-tekst kun i `apps/admin/src/i18n/da.json` og `en.json`.
- Ikoner kun via `apps/admin/src/components/icons.tsx` (`SparklesIcon`, `ImagePlusIcon` findes).
- Reformatér ikke hele filer. Rør kun det, opgaven kræver.
- Tests: én test pr. regel (PROJECT.md). Workeren har intet testscript; den verificeres med typecheck og build.
- Api'en laver ingen AI-kald; al AI sker i workeren.
- Audio er ikke med: kun `image`, `reel`, `carousel`.
- Jobbet: 1 forsøg, beholdes 1 time (`removeOnComplete: { age: 3600 }`, `removeOnFail: { age: 3600 }`). Editoren spørger hvert 3. sekund.

Kendt: api'ens fulde testsuite har ca. 42 fejl (`relation "public.posts" does not exist`) fra en anden sessions arbejde. Kør kun de testfiler, opgaven nævner.

---

### Task 1: Delte skemaer og `suggestSlot`

**Files:**
- Create: `packages/shared/src/ai-drafts.ts`
- Create: `packages/shared/src/ai-drafts.test.ts`
- Modify: `packages/shared/src/index.ts` (ny linje efter `export * from './stock-photos';`)

**Interfaces:**
- Produces: `GENERATE_SINGLE_DRAFT`, `AiDraftFormatSchema`/`AiDraftFormat`, `RequestAiDraftSchema`/`RequestAiDraft`, `AiDraftVariantSchema`/`AiDraftVariant`, `AiDraftSchema`/`AiDraft`, `AiDraftJobSchema`/`AiDraftJob`, `AiDraftStatusSchema`/`AiDraftStatus`, `LocalTime`, `suggestSlot(from: string, now: LocalTime, taken: LocalTime[]): LocalTime`.

- [ ] **Step 1: Skriv den fejlende test**

`packages/shared/src/ai-drafts.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { suggestSlot } from './ai-drafts';

describe('næste ledige tidsrum', () => {
  it('springer passerede og optagne tidsrum over og går videre til næste dag', () => {
    const now = { day: '2026-12-07', time: '10:00' };
    // Morgenen er passeret; aftenen er ledig.
    expect(suggestSlot('2026-12-07', now, [])).toEqual({ day: '2026-12-07', time: '20:00' });
    // Aftenen er optaget, så næste morgen.
    expect(suggestSlot('2026-12-07', now, [{ day: '2026-12-07', time: '20:15' }])).toEqual({
      day: '2026-12-08',
      time: '06:30',
    });
  });
});
```

- [ ] **Step 2: Kør testen og se den fejle**

Run: `pnpm --filter @storvify/shared exec vitest run src/ai-drafts.test.ts`
Expected: FAIL (modulet `./ai-drafts` findes ikke).

- [ ] **Step 3: Skriv modulet**

`packages/shared/src/ai-drafts.ts`:

```ts
import { z } from 'zod';
import { POST_SLOTS, PostMediaTypeSchema, PostProfileSchema } from './social-posts';

// Et opslag lavet med AI fra editoren (docs/MARKETING.md). Jobbet ligger i
// social-drafts-køen ved siden af ugens udkast.
export const GENERATE_SINGLE_DRAFT = 'generate-single-draft';

/** Formatet, vi beder om. auto: AI'en vælger. Audio laves ikke herfra. */
export const AiDraftFormatSchema = z.enum(['auto', 'image', 'reel', 'carousel']);
export type AiDraftFormat = z.infer<typeof AiDraftFormatSchema>;

export const RequestAiDraftSchema = z.object({
  idea: z.string().trim().min(1).max(2000),
  // Idéen fra Idébanken, opslaget bygger på. Null: fritekst.
  ideaId: z.uuid().nullable().default(null),
  format: AiDraftFormatSchema.default('auto'),
});
export type RequestAiDraft = z.infer<typeof RequestAiDraftSchema>;

/** Én udgave (da eller en) af forslaget, som editoren fylder ud. */
export const AiDraftVariantSchema = z.object({
  profile: PostProfileSchema,
  caption: z.string(),
  mediaUrl: z.url(),
  mediaType: PostMediaTypeSchema,
  carouselUrls: z.array(z.url()).nullable(),
  // Grafikken med originalfotoet, når fotoet er redigeret.
  uneditedMediaUrl: z.url().nullable(),
});
export type AiDraftVariant = z.infer<typeof AiDraftVariantSchema>;

/** Workerens svar: forslaget, der endnu ikke er et opslag. */
export const AiDraftSchema = z.object({
  variants: z.array(AiDraftVariantSchema).min(1).max(2),
  photoId: z.uuid().nullable(),
  bookId: z.uuid().nullable(),
  campaignId: z.uuid().nullable(),
  ideaId: z.uuid().nullable(),
  editsRejected: z.number().int(),
  editsFailed: z.number().int(),
});
export type AiDraft = z.infer<typeof AiDraftSchema>;

export const AiDraftJobSchema = z.object({ jobId: z.string() });
export type AiDraftJob = z.infer<typeof AiDraftJobSchema>;

export const AiDraftStatusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('running') }),
  z.object({ state: z.literal('done'), draft: AiDraftSchema }),
  z.object({ state: z.literal('failed'), reason: z.string() }),
]);
export type AiDraftStatus = z.infer<typeof AiDraftStatusSchema>;

/** En dag ("YYYY-MM-DD") og et klokkeslæt ("HH:MM") i dansk tid. */
export interface LocalTime {
  day: string;
  time: string;
}

function nextDay(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * "Hvor passer den bedst ind": starten af det første tidsrum i POST_SLOTS fra
 * dagen from (tidligst i dag), som ikke er begyndt og ikke har et opslag.
 * taken er de planlagte opslags tidspunkter. Ser 14 dage frem.
 */
export function suggestSlot(from: string, now: LocalTime, taken: LocalTime[]): LocalTime {
  const first = from < now.day ? now.day : from;
  let day = first;
  for (let i = 0; i < 14; i++) {
    for (const slot of POST_SLOTS) {
      const passed = day === now.day && now.time >= slot.from;
      const busy = taken.some((t) => t.day === day && t.time >= slot.from && t.time <= slot.to);
      if (!passed && !busy) return { day, time: slot.from };
    }
    day = nextDay(day);
  }
  return { day: first, time: POST_SLOTS[0].from };
}
```

Tilføj i `packages/shared/src/index.ts` efter `export * from './stock-photos';`:

```ts
export * from './ai-drafts';
```

- [ ] **Step 4: Kør testen og typecheck**

Run: `pnpm --filter @storvify/shared exec vitest run src/ai-drafts.test.ts && pnpm --filter @storvify/shared typecheck`
Expected: PASS, ingen typefejl.

- [ ] **Step 5: Stop uden commit** (Claude committer ikke).

---

### Task 2: Gem med idé, foto og uredigeret grafik

**Files:**
- Modify: `packages/shared/src/social-posts.ts` (`PostVariantSchema` ca. linje 185, `SavePostGroupSchema` ca. linje 199)
- Modify: `apps/api/src/social/social.service.ts` (`saveGroup`, ca. linje 219-280)
- Create: `apps/api/src/social/save-group.test.ts`

**Interfaces:**
- Consumes: intet fra Task 1.
- Produces: `PostVariant.photoId?: string | null`, `PostVariant.uneditedMediaUrl?: string | null`, `SavePostGroup.ideaId?: string | null`. Bruges kun ved en ny række (variant uden `id`). Gemmes med `ideaId`, sættes idéen til `used` i samme transaktion.

- [ ] **Step 1: Udvid skemaerne**

I `PostVariantSchema` efter `carouselUrls`:

```ts
  // Fra et AI-forslag: fotoet og grafikken med originalfotoet. Kun for en ny udgave.
  photoId: z.uuid().nullable().optional(),
  uneditedMediaUrl: z.url().nullable().optional(),
```

I `SavePostGroupSchema` efter `campaignId`:

```ts
  // Idéen fra Idébanken, et nyt opslag bygger på. Den markeres brugt.
  ideaId: z.uuid().nullable().optional(),
```

- [ ] **Step 2: Skriv den fejlende test**

`apps/api/src/social/save-group.test.ts`. Opsætningen følger `photos.test.ts` (PGlite med `auth`-skemaet og drizzle-kit-migrationen):

```ts
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PostVisitsService } from './post-visits.service';
import type { TranslationService } from '../translation/translation.service';
import { SocialService } from './social.service';
import type { SocialStorage } from './social-storage';

vi.mock('varlock/env', () => ({ ENV: {} }));

let db: Db;
let social: SocialService;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  const queue = { add: vi.fn() } as unknown as Queue;
  social = new SocialService(
    db,
    {} as SocialStorage,
    queue,
    {} as TranslationService,
    queue,
    {} as PostVisitsService,
  );
});

describe('gem et opslag fra en idé', () => {
  it('det nye opslag får idéen og fotoet, og idéen markeres brugt', async () => {
    const [idea] = await db.insert(schema.contentIdeas).values({ kind: 'idea', body: 'Julegaven' }).returning();
    const [photo] = await db
      .insert(schema.stockPhotos)
      .values({ path: 'library/a.jpg', description: 'Et køkken', hasPeople: false, source: 'own', status: 'ready' })
      .returning();
    const { items } = await social.saveGroup({
      scheduledAt: new Date().toISOString(),
      platforms: ['instagram'],
      bookId: null,
      campaignId: null,
      ideaId: idea!.id,
      status: 'draft',
      removeIds: [],
      variants: [
        {
          id: null,
          profile: 'da',
          caption: 'Hej',
          mediaUrl: 'https://cdn/edited.jpg',
          mediaType: 'image',
          carouselUrls: null,
          photoId: photo!.id,
          uneditedMediaUrl: 'https://cdn/original.jpg',
        },
      ],
    });
    const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, items[0]!.id));
    expect(post).toMatchObject({ ideaId: idea!.id, photoId: photo!.id, uneditedMediaUrl: 'https://cdn/original.jpg' });
    const [after] = await db.select().from(schema.contentIdeas).where(eq(schema.contentIdeas.id, idea!.id));
    expect(after!.status).toBe('used');
  });
});
```

Ret felterne i `stockPhotos.values`, så de matcher tabellen i `packages/db/src/schema/social.ts`.

- [ ] **Step 3: Kør testen og se den fejle**

Run: `pnpm --filter @storvify/api exec vitest run src/social/save-group.test.ts`
Expected: FAIL: `ideaId` og `photoId` er null, og idéen er stadig `new`.

- [ ] **Step 4: Gem felterne i `saveGroup`**

Erstat `else`-grenen for en ny udgave:

```ts
        } else {
          // Et nyt opslag fra editoren har intet link, som i dag. Fra et
          // AI-forslag følger fotoet og grafikken med originalfotoet med.
          const [row] = await tx
            .insert(posts)
            .values({
              ...values,
              ideaId: input.ideaId ?? null,
              photoId: variant.photoId ?? null,
              uneditedMediaUrl: variant.uneditedMediaUrl ?? null,
            })
            .returning({ id: posts.id });
          saved.push(row!.id);
        }
```

Lige før `return saved;` i transaktionen:

```ts
      // Idéen er brugt, når et opslag bygger på den.
      if (input.ideaId) {
        await tx.update(contentIdeas).set({ status: 'used' }).where(eq(contentIdeas.id, input.ideaId));
      }
```

(`contentIdeas` og `eq` er allerede importeret i filen.)

- [ ] **Step 5: Kør testen og typecheck**

Run: `pnpm --filter @storvify/api exec vitest run src/social/save-group.test.ts && pnpm --filter @storvify/api typecheck`
Expected: PASS, ingen typefejl.

- [ ] **Step 6: Stop uden commit.**

---

### Task 3: Api-ruter, api-klient og hooks til forslaget

**Files:**
- Create: `apps/api/src/social/ai-drafts.service.ts`
- Create: `apps/api/src/social/ai-drafts.test.ts`
- Modify: `apps/api/src/social/social.controller.ts` (constructor og to nye ruter efter `generateDrafts`)
- Modify: `apps/api/src/social/social.module.ts` (provider)
- Modify: `packages/api-client/src/client.ts` (efter `swapPhoto`, ca. linje 742)
- Modify: `packages/api-client/src/query-keys.ts` (efter `socialComments`)
- Modify: `packages/api-client/src/hooks.tsx` (efter `useGenerateDrafts`)

**Interfaces:**
- Consumes (Task 1): `GENERATE_SINGLE_DRAFT`, `RequestAiDraftSchema`, `RequestAiDraft`, `AiDraftSchema`, `AiDraftJobSchema`, `AiDraftJob`, `AiDraftStatusSchema`, `AiDraftStatus`.
- Produces: `POST /admin/social/ai-drafts` → `AiDraftJob` (202), `GET /admin/social/ai-drafts/:jobId` → `AiDraftStatus` (404 for ukendt id). Klient: `api.admin.social.startAiDraft(input)`, `api.admin.social.aiDraft(jobId)`. Hooks: `useStartAiDraft()`, `useAiDraft(jobId: string | null)`.

- [ ] **Step 1: Skriv den fejlende test**

`apps/api/src/social/ai-drafts.test.ts`:

```ts
import { NotFoundException } from '@nestjs/common';
import { GENERATE_SINGLE_DRAFT } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { describe, expect, it, vi } from 'vitest';
import { AiDraftsService } from './ai-drafts.service';

const DRAFT = {
  variants: [
    { profile: 'da', caption: 'Hej', mediaUrl: 'https://cdn/a.jpg', mediaType: 'image', carouselUrls: null, uneditedMediaUrl: null },
  ],
  photoId: null,
  bookId: null,
  campaignId: null,
  ideaId: null,
  editsRejected: 0,
  editsFailed: 0,
};

describe('AI-forslag i editoren', () => {
  it('lægges i køen, og status svarer done med udkastet eller failed med grunden', async () => {
    const jobs = new Map<string, { name: string; state: string; returnvalue?: unknown; failedReason?: string }>();
    const queue = {
      add: vi.fn(async (name: string) => {
        jobs.set('1', { name, state: 'active' });
        return { id: '1' };
      }),
      getJob: vi.fn(async (id: string) => {
        const job = jobs.get(id);
        return job && { ...job, getState: async () => job.state };
      }),
    };
    const service = new AiDraftsService(queue as unknown as Queue);

    const { jobId } = await service.start({ idea: 'Julegaven', ideaId: null, format: 'auto' });
    expect(queue.add).toHaveBeenCalledWith(
      GENERATE_SINGLE_DRAFT,
      { idea: 'Julegaven', ideaId: null, format: 'auto' },
      expect.objectContaining({ attempts: 1 }),
    );
    expect(await service.status(jobId)).toEqual({ state: 'running' });

    Object.assign(jobs.get('1')!, { state: 'completed', returnvalue: DRAFT });
    expect(await service.status(jobId)).toEqual({ state: 'done', draft: DRAFT });

    Object.assign(jobs.get('1')!, { state: 'failed', failedReason: 'Intet bud bestod tjekket: lød som reklame' });
    expect(await service.status(jobId)).toEqual({ state: 'failed', reason: 'Intet bud bestod tjekket: lød som reklame' });

    await expect(service.status('ukendt')).rejects.toBeInstanceOf(NotFoundException);
  });
});
```

- [ ] **Step 2: Kør testen og se den fejle**

Run: `pnpm --filter @storvify/api exec vitest run src/social/ai-drafts.test.ts`
Expected: FAIL (modulet `./ai-drafts.service` findes ikke).

- [ ] **Step 3: Skriv servicen**

`apps/api/src/social/ai-drafts.service.ts`:

```ts
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AiDraftSchema,
  GENERATE_SINGLE_DRAFT,
  QUEUES,
  type AiDraftJob,
  type AiDraftStatus,
  type RequestAiDraft,
} from '@storvify/shared';
import type { Queue } from 'bullmq';

// Jobbet og dets resultat beholdes en time, så editoren kan nå at hente det.
const KEEP = { age: 3600 };

/**
 * Et opslag lavet med AI fra editoren. Workeren laver det
 * (social-drafts.processor.ts) og returnerer det uden at gemme; det bliver
 * først et opslag, når vi gemmer i editoren. Api'en laver ingen AI-kald.
 */
@Injectable()
export class AiDraftsService {
  constructor(@InjectQueue(QUEUES.socialDrafts) private readonly queue: Queue) {}

  // Ét forsøg: et nyt forsøg koster igen, og vi kan selv trykke igen.
  async start(input: RequestAiDraft): Promise<AiDraftJob> {
    const job = await this.queue.add(GENERATE_SINGLE_DRAFT, input, {
      attempts: 1,
      removeOnComplete: KEEP,
      removeOnFail: KEEP,
    });
    return { jobId: job.id! };
  }

  async status(jobId: string): Promise<AiDraftStatus> {
    const job = await this.queue.getJob(jobId);
    if (!job || job.name !== GENERATE_SINGLE_DRAFT) throw new NotFoundException();
    const state = await job.getState();
    if (state === 'completed') return { state: 'done', draft: AiDraftSchema.parse(job.returnvalue) };
    if (state === 'failed') return { state: 'failed', reason: job.failedReason || 'Ukendt fejl' };
    return { state: 'running' };
  }
}
```

- [ ] **Step 4: Ruter og provider**

I `social.controller.ts`: tilføj `RequestAiDraftSchema`, `type AiDraftJob`, `type AiDraftStatus` og `type RequestAiDraft` til importen fra `@storvify/shared`, `import { AiDraftsService } from './ai-drafts.service';`, `private readonly aiDrafts: AiDraftsService,` sidst i constructoren, og efter `generateDrafts`:

```ts
  @Post('ai-drafts')
  @HttpCode(202)
  startAiDraft(@Body(new ZodValidationPipe(RequestAiDraftSchema)) input: RequestAiDraft): Promise<AiDraftJob> {
    return this.aiDrafts.start(input);
  }

  @Get('ai-drafts/:jobId')
  aiDraft(@Param('jobId') jobId: string): Promise<AiDraftStatus> {
    return this.aiDrafts.status(jobId);
  }
```

I `social.module.ts`: tilføj `AiDraftsService` til `providers` (og importen) ved siden af `PhotosService`.

- [ ] **Step 5: Klient, nøgle og hooks**

`packages/api-client/src/client.ts`, efter `swapPhoto` (tilføj de nye skemaer og typer til importen fra `@storvify/shared`):

```ts
        startAiDraft: (input: RequestAiDraft): Promise<AiDraftJob> =>
          request(AiDraftJobSchema, '/admin/social/ai-drafts', { method: 'POST', body: JSON.stringify(input) }),
        aiDraft: (jobId: string): Promise<AiDraftStatus> =>
          request(AiDraftStatusSchema, `/admin/social/ai-drafts/${encodeURIComponent(jobId)}`),
```

`packages/api-client/src/query-keys.ts`, efter `socialComments`:

```ts
    socialAiDraft: (jobId: string) => ['admin', 'social', 'ai-draft', jobId] as const,
```

`packages/api-client/src/hooks.tsx`, efter `useGenerateDrafts` (tilføj `RequestAiDraft` til typeimporten):

```ts
/** Start et opslag med AI. Svaret er jobbets id; resultatet hentes med useAiDraft. */
export function useStartAiDraft() {
  const api = useApiClient();
  return useMutation({ mutationFn: (input: RequestAiDraft) => api.admin.social.startAiDraft(input) });
}

/** Status på et AI-forslag. Spørger hvert 3. sekund, til det er færdigt, fejlet eller væk. */
export function useAiDraft(jobId: string | null) {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialAiDraft(jobId ?? ''),
    queryFn: () => api.admin.social.aiDraft(jobId!),
    enabled: !!jobId,
    retry: false,
    refetchInterval: (query) =>
      query.state.status === 'error' || (query.state.data && query.state.data.state !== 'running') ? false : 3000,
  });
}
```

- [ ] **Step 6: Kør testen, typecheck og build**

Run: `pnpm --filter @storvify/api exec vitest run src/social/ai-drafts.test.ts && pnpm --filter @storvify/api typecheck && pnpm --filter @storvify/api-client typecheck`
Expected: PASS, ingen typefejl.

- [ ] **Step 7: Stop uden commit.**

---

### Task 4: Workeren laver ét opslag

**Files:**
- Create: `packages/prompts/src/social-draft.ts`
- Modify: `packages/prompts/src/index.ts` (eksport)
- Modify: `apps/worker/src/social-drafts/drafts.ts` (`SingleDraftSchema` efter `Draft`-typen)
- Modify: `apps/worker/src/social-drafts/social-drafts.processor.ts`

**Interfaces:**
- Consumes (Task 1): `GENERATE_SINGLE_DRAFT`, `RequestAiDraftSchema`, `RequestAiDraft`, `AiDraft`.
- Produces: `socialDraftDaV1: PromptDefinition<SocialDraftVars>`, `SingleDraftSchema`. Jobbet `GENERATE_SINGLE_DRAFT` returnerer et `AiDraft`; fejler med en `Error`, hvis besked bliver `failedReason`.

- [ ] **Step 1: Prompten**

`packages/prompts/src/social-draft.ts`:

```ts
import { socialDraftsDaV8 } from './social-drafts';
import type { PromptDefinition } from './types';

export interface SocialDraftVars extends Record<string, string> {
  idea: string;
  format: string;
  today: string;
  books: string;
  campaigns: string;
  photos: string;
  recent: string;
  best: string;
}

/**
 * Ét opslag om en idé, lavet med det samme fra editoren i admin. Samme
 * brand-hjerne, formater og fotoregler som ugens udkast (systemteksten deles),
 * men ét emne og ingen dag eller tidsrum; dem vælger vi selv.
 */
export const socialDraftDaV1: PromptDefinition<SocialDraftVars> = {
  id: 'social-draft',
  version: 1,
  locale: 'da',
  system: socialDraftsDaV8.system,
  render: (v) => `Lav ét opslag om denne idé, og skriv tre forskellige bud på det, hver med sin vinkel og overskrift. Vi vælger det bedste.

Idéen:
${v.idea}

Format: ${v.format}. Aldrig audio.

I dag er ${v.today}. Kampagner, der kører nu (brug en kun, hvis idéen handler om den). Profilerne i klammer er dem, kampagnen gælder for:
${v.campaigns || '(ingen)'}

Bøger med samtykke (må bruges, og kun disse):
${v.books || '(ingen)'}

Fotos i biblioteket (vælg kun blandt disse):
${v.photos || '(ingen endnu)'}

Vores seneste opslag (gentag dem ikke):
${v.recent || '(ingen endnu)'}

De opslag, der klarede sig bedst (lær af dem):
${v.best || '(ingen tal endnu)'}

Sæt bookId til bogens id, når et bud bruger en bog fra listen, ellers tom streng. ideaId er altid tom streng. Sæt campaignId til kampagnens id, når et bud handler om en kampagne, ellers tom streng. En anmeldelse eller et citat gengives ordret og uden navn. Felter, et format ikke bruger, er tomme.

Felterne med _en (caption_en, headline_en, body_en, lines_en, slides_en, excerpt_en) er den engelske udgave af de samme felter. Hører buddet til en kampagne, der kun gælder den danske profil, er felterne med _en tomme.`,
};
```

`packages/prompts/src/index.ts`, efter linjen med `socialDraftsDaV8`:

```ts
export { socialDraftDaV1, type SocialDraftVars } from './social-draft';
```

- [ ] **Step 2: Skemaet for ét opslag**

`apps/worker/src/social-drafts/drafts.ts`, efter `export type Draft = ...`:

```ts
/** Claudes svar på ét opslag fra editoren: tre bud uden dag og tidsrum. */
export const SingleDraftSchema = z.object({
  drafts: z.array(DraftsSchema.shape.drafts.element.omit({ day: true, slot: true })),
});
```

- [ ] **Step 3: Del pipelinen i processoren**

I `social-drafts.processor.ts`:

1. Imports: tilføj `type Job` til `import type { Queue } from 'bullmq';`, `socialDraftDaV1` fra `@storvify/prompts`, `GENERATE_SINGLE_DRAFT`, `RequestAiDraftSchema`, `type AiDraft` og `type RequestAiDraft` fra `@storvify/shared`, og `copenhagenDay` og `SingleDraftSchema` fra `./drafts`.

2. Omdøb den nuværende `async process(): Promise<void>` til `private async weekly(): Promise<void>`, og tilføj før den:

```ts
  // Ugens udkast (torsdag og "Lav udkast nu") eller ét opslag fra editoren.
  async process(job: Job): Promise<AiDraft | void> {
    if (job.name === GENERATE_SINGLE_DRAFT) return this.single(RequestAiDraftSchema.parse(job.data));
    return this.weekly();
  }
```

3. Tilføj metoden `versions` før `renderSafely`:

```ts
  /**
   * Udgaverne af et valgt bud pr. profil: samme foto til begge (redigeret,
   * hvis Claude bad om det, fotoet er uden mennesker, og ægthedstjekket
   * godkender), grafikken og, er fotoet redigeret, grafikken med originalen,
   * så admin kan skifte. Kun første slide af den: det er den, der skiftes.
   */
  private async versions(
    draft: Draft,
    profiles: PostProfile[],
    photos: Awaited<ReturnType<typeof libraryPhotos>>,
    label: string,
  ) {
    const choice = draft.format === 'audio' ? null : pickPhoto(photos, draft);
    const resolved = choice
      ? await resolvePhoto(choice, {
          edit: editWithFlux,
          check: (original, edited, instruction) => looksAuthentic(this.hooks(), original, edited, instruction),
        })
      : null;
    if (resolved?.error) {
      this.logger.warn(`Photo edit for ${label} failed: ${(resolved.error as Error).message}; using the original`);
    } else if (resolved?.rejected) {
      this.logger.warn(`Photo edit for ${label} rejected; using the original`);
    }
    const items = [];
    for (const profile of profiles) {
      const version = profile === 'en' ? englishOf(draft) : draft;
      const { media, photo } = await this.renderSafely(version, profile, choice, resolved, label);
      const unedited =
        photo === 'edited'
          ? await this.render(version, profile, choice, choice!.photo.url, true).catch((error: Error) => {
              this.logger.warn(`Render with the unedited photo for ${label} failed: ${error.message}`);
              return null;
            })
          : null;
      items.push({
        profile,
        version,
        media,
        photoId: photo === 'none' ? null : (choice?.photo.id ?? null),
        uneditedMediaUrl: unedited?.mediaUrl ?? null,
      });
    }
    return { items, editFailed: !!resolved?.error, editRejected: !resolved?.error && !!resolved?.rejected };
  }
```

4. I `weekly()`'s løkke: erstat alt fra `// Samme foto til begge udgaver.` til og med `for (const profile of profiles) { ... }` med:

```ts
        const campaign = running.get(draft.campaignId);
        // Kampagnens profiler, ellers begge. Uden engelsk tekst kun dansk.
        const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
          (profile) => profile === 'da' || draft.caption_en.trim(),
        );
        const { items, editFailed, editRejected } = await this.versions(draft, profiles, photos, `day ${day} ${slot}`);
        if (editFailed) editsFailed++;
        else if (editRejected) editsRejected++;
        // Begge udgaver får samme tidspunkt og hører sammen.
        const scheduledAt = copenhagenTime(addDays(monday, draft.day), slotTime(draft.slot));
        const groupId = items.length > 1 ? randomUUID() : null;
        for (const item of items) {
          await this.db.insert(posts).values({
            status: 'draft',
            scheduledAt,
            platforms: ['instagram', 'facebook'],
            caption: item.version.caption.trim(),
            ...item.media,
            photoId: item.photoId,
            uneditedMediaUrl: item.uneditedMediaUrl,
            profile: item.profile,
            groupId,
            // Kun en bog med samtykke; ellers ingen bog.
            bookId: allowed.has(draft.bookId) ? draft.bookId : null,
            ideaId: known.has(draft.ideaId) ? draft.ideaId : null,
            campaignId: campaign ? campaign.id : null,
            // Facebook-opslaget linker til profilens landing med UTM (profileLink).
            linkUrl: item.profile === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA,
          });
        }
```

Resten af løkken (`if (known.has(draft.ideaId)) used.add(...)`, `created++`, `catch`) og Google Chat-beskeden er uændret. Eneste adfærdsforskel: begge udgaver renderes, før de indsættes, så en fejlet render ikke længere efterlader en halv gruppe.

5. Tilføj metoden `single` efter `weekly()`:

```ts
  /**
   * Ét opslag om en idé fra editoren: samme kontekst, tre bud og tjek som
   * ugens udkast, men intet indsættes. Resultatet er jobbets returværdi, og
   * editoren henter det via api'en. Består intet bud, fejler jobbet med
   * grundene, som editoren viser.
   */
  private async single(input: RequestAiDraft): Promise<AiDraft> {
    const today = copenhagenDay(new Date());
    const consented = await this.consentedBooks();
    const campaigns = await this.campaigns(today, today);
    const photos = await libraryPhotos(this.db);
    const { output } = await parse(this.hooks(), 'social_draft', SingleDraftSchema, {
      system: socialDraftDaV1.system,
      maxTokens: 16000,
      // Marketings egen nøgle, adskilt fra bøgerne.
      client: marketingClaude,
      messages: [
        {
          role: 'user',
          content: socialDraftDaV1.render({
            idea: input.idea,
            format: input.format === 'auto' ? 'vælg selv mellem image, reel og carousel' : input.format,
            today,
            books: consented.map((b) => `- id ${b.id}: "${b.title}"\n  Uddrag: ${b.excerpt}`).join('\n'),
            campaigns: campaigns
              .map((c) => `- id ${c.id}: ${c.title} (${c.startsOn} til ${c.endsOn}) [${c.profiles.join(', ')}]: ${c.brief.replace(/\s+/g, ' ')}`)
              .join('\n'),
            photos: photos
              .map((p) => `- id ${p.id} (mennesker: ${p.hasPeople ? 'ja' : 'nej'}): ${p.description.replace(/\s+/g, ' ')}`)
              .join('\n'),
            recent: await this.recentCaptions(),
            best: await bestPosts(this.db),
          }),
        },
      ],
    });
    const candidates: Draft[] = output.drafts
      .map((d) => ({ ...d, day: 0, slot: 'morning' as const }))
      .filter((d) => d.format !== 'audio' && (input.format === 'auto' || d.format === input.format));
    if (candidates.length === 0) throw new Error('Claude gav intet bud i det valgte format');
    const { draft, problems } = await bestDraft(this.hooks(), candidates);
    if (!draft) throw new Error(`Intet bud bestod tjekket: ${problems.join(', ')}`);
    const campaign = campaigns.find((c) => c.id === draft.campaignId);
    const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
      (profile) => profile === 'da' || draft.caption_en.trim(),
    );
    const { items, editFailed, editRejected } = await this.versions(draft, profiles, photos, 'single draft');
    return {
      variants: items.map((item) => ({
        profile: item.profile,
        caption: item.version.caption.trim(),
        mediaUrl: item.media.mediaUrl,
        mediaType: item.media.mediaType,
        carouselUrls: item.media.carouselUrls,
        uneditedMediaUrl: item.uneditedMediaUrl,
      })),
      photoId: items[0]?.photoId ?? null,
      // Kun en bog med samtykke; ellers ingen bog.
      bookId: consented.some((b) => b.id === draft.bookId) ? draft.bookId : null,
      campaignId: campaign?.id ?? null,
      ideaId: input.ideaId,
      editsRejected: editRejected ? 1 : 0,
      editsFailed: editFailed ? 1 : 0,
    };
  }
```

Opdatér klassens doc-kommentar med én sætning: "Laver også ét opslag med det samme, når vi beder om det i editoren (GENERATE_SINGLE_DRAFT)."

- [ ] **Step 4: Typecheck, lint og build**

Run: `pnpm --filter @storvify/prompts typecheck && pnpm --filter @storvify/worker typecheck && pnpm --filter @storvify/worker build && pnpm --filter @storvify/worker lint`
Expected: ingen fejl. Kør ikke jobbet (det koster penge).

- [ ] **Step 5: Stop uden commit.**

---

### Task 5: Editoren og Idébanken

**Files:**
- Modify: `apps/admin/src/components/post-editor.tsx`
- Modify: `apps/admin/src/routes/social-ideas.tsx`
- Modify: `apps/admin/src/i18n/da.json`, `apps/admin/src/i18n/en.json`

**Interfaces:**
- Consumes: `useStartAiDraft`, `useAiDraft`, `useAdminPosts` (api-client); `suggestSlot`, `AiDraftFormatSchema`, `type AiDraft`, `type AiDraftFormat`, `type LocalTime` (shared); `SavePostGroup.ideaId`, `PostVariant.photoId`/`uneditedMediaUrl` (Task 2).
- Produces: `PostEditor` får prop `idea?: { id: string; body: string }`.

- [ ] **Step 1: Oversættelser**

Tilføj i `da.json` (ved de andre `social.`-nøgler, og `ideas.makePost` ved `ideas.`-nøglerne):

```json
  "social.ai.mode": "Lav med AI",
  "social.ai.upload": "Upload selv",
  "social.ai.idea": "Hvad skal opslaget handle om?",
  "social.ai.format": "Format",
  "social.ai.format.auto": "AI vælger",
  "social.ai.format.image": "Billede",
  "social.ai.format.reel": "Reel",
  "social.ai.format.carousel": "Karrusel",
  "social.ai.generate": "Lav indhold",
  "social.ai.again": "Lav et nyt forslag",
  "social.ai.working": "Laver opslaget. Det tager 1-2 minutter.",
  "social.ai.failed": "Opslaget kunne ikke laves: {reason}",
  "social.ai.expired": "Forslaget er udløbet. Lav et nyt.",
  "social.ai.originalPhoto": "Fotoredigeringen blev ikke brugt, så grafikken har originalfotoet.",
  "social.nextSlot": "Næste ledige tid",
  "ideas.makePost": "Lav opslag",
```

Og i `en.json`:

```json
  "social.ai.mode": "Make with AI",
  "social.ai.upload": "Upload your own",
  "social.ai.idea": "What should the post be about?",
  "social.ai.format": "Format",
  "social.ai.format.auto": "AI decides",
  "social.ai.format.image": "Image",
  "social.ai.format.reel": "Reel",
  "social.ai.format.carousel": "Carousel",
  "social.ai.generate": "Create content",
  "social.ai.again": "Make a new suggestion",
  "social.ai.working": "Making the post. It takes 1-2 minutes.",
  "social.ai.failed": "The post could not be made: {reason}",
  "social.ai.expired": "The suggestion has expired. Make a new one.",
  "social.ai.originalPhoto": "The photo edit was not used, so the graphic has the original photo.",
  "social.nextSlot": "Next free slot",
  "ideas.makePost": "Make post",
```

- [ ] **Step 2: Hjælpere og tilstand i `post-editor.tsx`**

Imports: tilføj `useAdminPosts`, `useAiDraft`, `useStartAiDraft` til importen fra `@storvify/api-client`; `AiDraftFormatSchema`, `suggestSlot`, `type AiDraft`, `type AiDraftFormat`, `type LocalTime` til importen fra `@storvify/shared`; `SparklesIcon` til importen fra `./icons`.

Gør `initialSlides` brugbar for et forslag ved kun at ændre parameterens type:

```ts
function initialSlides(post: Pick<AdminPost, 'carouselUrls' | 'mediaUrl' | 'mediaType'>): Slide[] {
```

Tilføj under `localTime`:

```ts
// Dagen n dage efter day ("YYYY-MM-DD"), i browserens tid.
function addLocalDays(day: string, n: number): string {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + n);
  return localDay(date);
}
```

Tilføj `idea` til props:

```ts
  // En idé fra Idébanken, et nyt opslag bygger på (Lav opslag).
  idea?: { id: string; body: string };
```

og i destruktureringen `idea,` efter `onClose,`.

Tilføj efter `const [tried, setTried] = useState(false);`:

```ts
  // Et nyt opslag starter med AI; et gemt opslag rettes som i dag.
  const isNew = posts.length === 0;
  const [mode, setMode] = useState<'ai' | 'upload'>(isNew ? 'ai' : 'upload');
  const [ideaText, setIdeaText] = useState(idea?.body ?? '');
  const [format, setFormat] = useState<AiDraftFormat>('auto');
  const [jobId, setJobId] = useState<string | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  // Det seneste forslag, editoren er fyldt ud med.
  const [ai, setAi] = useState<AiDraft | null>(null);
  const startAi = useStartAiDraft();
  const aiStatus = useAiDraft(jobId);
  // De planlagte opslag de næste 3 uger, til "Næste ledige tid".
  const today = localDay(new Date());
  const planned = useAdminPosts({
    from: new Date(`${today}T00:00:00`).toISOString(),
    to: new Date(`${addLocalDays(today, 21)}T00:00:00`).toISOString(),
  });
  const taken: LocalTime[] = (planned.data?.items ?? [])
    .filter((p) => p.status !== 'rejected' && !posts.some((own) => own.id === p.id))
    .map((p) => ({ day: localDay(new Date(p.scheduledAt)), time: localTime(new Date(p.scheduledAt)) }));
  const aiRunning = startAi.isPending || (!!jobId && (aiStatus.isPending || aiStatus.data?.state === 'running'));
  const aiFailed = aiStatus.data?.state === 'failed' ? aiStatus.data.reason : null;
  const aiExpired = aiStatus.error instanceof ApiError && aiStatus.error.status === 404;
```

Tilføj efter `useEffect`-blokken med Escape:

```ts
  // Et færdigt forslag fylder editoren ud én gang pr. job.
  useEffect(() => {
    const result = aiStatus.data;
    if (!jobId || result?.state !== 'done' || applied === jobId) return;
    setApplied(jobId);
    applyDraft(result.draft);
  }, [aiStatus.data, jobId, applied]);
```

Tilføj efter `toggleEnglish`:

```ts
  function suggestTime(from: string) {
    const now = new Date();
    const slot = suggestSlot(from, { day: localDay(now), time: localTime(now) }, taken);
    setOn(slot.day);
    setTime(slot.time);
  }

  function generate() {
    startAi.mutate(
      { idea: ideaText.trim(), ideaId: idea?.id ?? null, format },
      { onSuccess: ({ jobId: id }) => setJobId(id) },
    );
  }

  // Hver udgave har sin egen grafik (teksten står på den), så engelsk får sine egne medier.
  function applyDraft(draft: AiDraft) {
    setAi(draft);
    setDrafts((all) => {
      const next = { ...all };
      for (const variant of draft.variants) {
        next[variant.profile] = { ...all[variant.profile], caption: variant.caption, slides: initialSlides(variant) };
      }
      return next;
    });
    const chosen = PostProfileSchema.options.filter((p) => draft.variants.some((v) => v.profile === p));
    setProfiles(chosen);
    setSameMedia(chosen.length < 2);
    setBookId(draft.bookId ?? '');
    setCampaignId(draft.campaignId ?? '');
    suggestTime(on);
    show(chosen[0]!);
  }
```

- [ ] **Step 3: Gem idéen, fotoet og den uredigerede grafik**

I `submit`, i `save.mutate({...})`: tilføj efter `campaignId: campaignId || null,`:

```ts
        ideaId: isNew ? (idea?.id ?? null) : undefined,
```

og i `variants: profiles.map(...)`, efter `carouselUrls: ...`:

```ts
            // Fotoet og originalgrafikken følger kun med, hvis grafikken stadig er AI'ens.
            ...(aiVariant && slides[0]!.url === aiVariant.mediaUrl
              ? { photoId: ai!.photoId, uneditedMediaUrl: aiVariant.uneditedMediaUrl }
              : {}),
```

med `const aiVariant = ai?.variants.find((v) => v.profile === profile);` som første linje i `map`-callbacken.

- [ ] **Step 4: Markup**

I `<fieldset>`, efter `failures.map(...)` og før `{mediaField(main, ...)}`:

```tsx
              {isNew && (
                <div role="radiogroup" aria-label={t('social.new')} className="flex flex-wrap gap-2">
                  {(['ai', 'upload'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={mode === option}
                      aria-pressed={mode === option}
                      onClick={() => setMode(option)}
                      className={toggleChip}
                    >
                      {option === 'ai' ? <SparklesIcon className="size-4" /> : <ImagePlusIcon className="size-4" />}
                      {t(option === 'ai' ? 'social.ai.mode' : 'social.ai.upload')}
                    </button>
                  ))}
                </div>
              )}

              {isNew && mode === 'ai' && (
                <div className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4">
                  <div className="space-y-2">
                    <label htmlFor="ai-idea" className="block font-medium">
                      {t('social.ai.idea')}
                    </label>
                    <textarea
                      id="ai-idea"
                      rows={3}
                      maxLength={2000}
                      value={ideaText}
                      onChange={(event) => setIdeaText(event.target.value)}
                      className="textarea w-full"
                    />
                  </div>
                  <div role="group" aria-label={t('social.ai.format')} className="flex flex-wrap gap-2">
                    {AiDraftFormatSchema.options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={format === option}
                        onClick={() => setFormat(option)}
                        className={toggleChip}
                      >
                        {t(`social.ai.format.${option}`)}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!ideaText.trim() || aiRunning}
                      onClick={generate}
                    >
                      {aiRunning ? <span className="loading loading-spinner loading-sm" /> : <SparklesIcon className="size-4" />}
                      {t(ai ? 'social.ai.again' : 'social.ai.generate')}
                    </button>
                    {aiRunning && (
                      <p role="status" className="sv-muted text-[14px]">
                        {t('social.ai.working')}
                      </p>
                    )}
                  </div>
                  {startAi.isError && <p role="alert" className="text-[14px] text-error">{t('support.error')}</p>}
                  {aiFailed && (
                    <p role="alert" className="text-[14px] text-error">
                      {t('social.ai.failed', { reason: aiFailed })}
                    </p>
                  )}
                  {aiExpired && <p role="alert" className="text-[14px] text-error">{t('social.ai.expired')}</p>}
                  {ai && ai.editsRejected + ai.editsFailed > 0 && (
                    <p className="sv-muted text-[14px]">{t('social.ai.originalPhoto')}</p>
                  )}
                </div>
              )}
```

Pak medier, tekst og den engelske boks ind, så de i AI-tilstand først vises, når der er et forslag: `{(mode === 'upload' || ai) && (<>` lige før `{mediaField(main, t('social.media'))}` og `</>)}` lige efter den afsluttende `)}` for `{main === 'da' && (...)}`. Indholdet indenfor indrykkes ikke om.

Under "Hvornår", efter `<div className="grid gap-2 ...">...</div>` og før `{!inSlot(time) && ...}`:

```tsx
                {!allPublished && (
                  <button type="button" className="link text-[14px]" onClick={() => suggestTime(on)}>
                    {t('social.nextSlot')}
                  </button>
                )}
```

Kontrollér, at `t('social.ai.failed', { reason })` passer til `useI18n`'s signatur (som `t('social.preview.when', { day, time })`). Passer en dynamisk nøgle som `` t(`social.ai.format.${option}`) `` ikke til nøgletypen, så gør som de andre dynamiske nøgler i filen (fx `` t(`social.platform.${p}`) ``).

- [ ] **Step 5: Knappen i Idébanken**

I `social-ideas.tsx`: importér `PostEditor` og `localDay` fra `'../components/post-editor'`, `SparklesIcon` fra `'../components/icons'` og `type AdminContentIdea` fra `'@storvify/shared'`. Tilføj tilstand øverst i komponenten:

```ts
  // Idéen, der laves et opslag om (Lav opslag).
  const [making, setMaking] = useState<AdminContentIdea | null>(null);
```

I hver `<li>`, før arkivér-knappen:

```tsx
                {idea.status === 'new' && (
                  <button type="button" className={`${softButton} btn-sm`} onClick={() => setMaking(idea)}>
                    <SparklesIcon className="size-4" />
                    {t('ideas.makePost')}
                  </button>
                )}
```

(Tilføj `softButton` til den eksisterende import fra `'../components/support-parts'`.) Og sidst i den yderste `<div>`:

```tsx
      {making && (
        <PostEditor
          posts={[]}
          day={localDay(new Date())}
          idea={{ id: making.id, body: making.body }}
          onClose={() => setMaking(null)}
        />
      )}
```

- [ ] **Step 6: Typecheck, lint, build og json**

Run: `pnpm --filter @storvify/admin typecheck && pnpm --filter @storvify/admin lint && pnpm --filter @storvify/admin build && node -e "JSON.parse(require('fs').readFileSync('apps/admin/src/i18n/da.json'));JSON.parse(require('fs').readFileSync('apps/admin/src/i18n/en.json'))"`
Expected: ingen fejl.

- [ ] **Step 7: Se det i browseren uden at lave et forslag**

Med `pnpm dev` kørende (udvikleren starter det): åbn admin på `/social`, tryk "Nyt opslag", og kontrollér, at **Lav med AI** er valgt, at Upload selv viser den gamle editor, og at **Næste ledige tid** sætter dato og tid. Åbn `/social/ideas` og kontrollér **Lav opslag** på en ny idé. Tryk ikke **Lav indhold** (det koster penge). Kræver panelet login, så følg memory-noten "Admin-UI uden login".

- [ ] **Step 8: Stop uden commit.**

---

### Task 6: Docs og spec

**Files:**
- Modify: `docs/MARKETING.md`
- Modify: `docs/BOOK_PIPELINE.md`
- Modify: `docs/RETENTION.md`
- Modify: `docs/superpowers/specs/2026-12-07-ai-opslag-i-editoren-design.md`

- [ ] **Step 1: MARKETING.md**

Find afsnittet om AI-udkastene, og tilføj et underafsnit:

```markdown
### Lav med AI i editoren

"Nyt opslag" starter med **Lav med AI**: skriv en idé, vælg evt. format
(billede, reel, karrusel), og tryk **Lav indhold**. Workeren laver ét opslag
med samme brand-hjerne, tre bud, Jev og fotobibliotek som ugens udkast
(1-2 minutter). Editoren fyldes ud, og vi retter, vælger tid (**Næste ledige
tid** foreslår næste tomme tidsrum) og gemmer som altid. **Upload selv** er
den gamle editor. I Idébanken åbner **Lav opslag** editoren med idéen
udfyldt; idéen markeres brugt, når opslaget gemmes. Ingen audio herfra.
```

- [ ] **Step 2: BOOK_PIPELINE.md**

Ved afsnittet om `socialDraftsDaV8`/ugens udkast, tilføj:

```markdown
- `socialDraftDaV1` (`packages/prompts/src/social-draft.ts`): ét opslag om en
  idé fra editoren, jobbet `GENERATE_SINGLE_DRAFT` i `social-drafts`-køen.
  Deler systemteksten med `socialDraftsDaV8`; tre bud, `bestDraft`, foto og
  render som ugens udkast, men intet indsættes: resultatet er jobbets
  returværdi (beholdes 1 time). Prisen gemmes i `ai_usage` som
  `social_draft` uden bog.
```

- [ ] **Step 3: RETENTION.md**

Ved `social-media`-bucket'en, tilføj:

```markdown
- Grafik fra et AI-forslag i editoren, der ikke gemmes, bliver liggende i
  `social-media` uden et opslag. Ingen persondata: kun vores egen tekst og
  fotos fra biblioteket. Forslaget selv ligger i Redis i højst 1 time.
  Oprydning af forældreløse filer er ikke bygget.
```

- [ ] **Step 4: Ret spec'en**

I spec'en under "Api": erstat `` `SavePostSchema` får `ideaId` `` med `` `SavePostGroupSchema` (det, editoren gemmer med) får `ideaId`, og `PostVariantSchema` får `photoId` og `uneditedMediaUrl` til en ny udgave ``. Ret også "Sådan er det i dag" tilsvarende (`SavePostGroupSchema` har kun `bookId` og `campaignId`).

- [ ] **Step 5: Stop uden commit.** Mind udvikleren om at committe.
