# Fotobibliotek til AI-udkastene: implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: Brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at udføre planen opgave for opgave. Trinene bruger checkbokse (`- [ ]`).

**Mål:** AI'ens grafik til opslag får rigtige fotos fra vores eget bibliotek bag teksten, valgt af Claude, stylet uden AI og kun redigeret lidt med Flux, når det er nødvendigt.

**Arkitektur:** Biblioteket er tabellen `stock_photos` med filer i `social-media`-bucket'en. Admin uploader, api'en opretter rækken og lægger `DESCRIBE_PHOTO` i `social`-køen, og workeren beskriver fotoet med Claude Haiku (vision). Ugens udkast vælger et foto pr. bud (`pickPhoto`), redigerer evt. med Flux og ægthedstjekker (`resolvePhoto`) og renderer grafikken med fokus og fade.

**Tech stack:** NestJS (api, worker, BullMQ), Drizzle og Supabase, Zod (`packages/shared`), Remotion, React (admin), TanStack Query (`packages/api-client`), Vitest, Black Forest Labs' API (FLUX.2 [pro]).

**Spec:** `docs/superpowers/specs/2026-12-07-fotobibliotek-design.md`

## Globale regler

- **Claude committer og pusher aldrig** (PROJECT.md). Hver opgave slutter med "stop og mind om commit", ikke med `git commit`.
- **Migrationer køres aldrig uden udviklerens ja.** `pnpm --filter @storvify/db generate` må køres; `pnpm migrate` må ikke.
- Bliv på `main`. Ingen worktrees.
- Ingen værdier i env-filer. `BFL_API_KEY` lægges i Infisical (Development og Production) af udvikleren.
- Tekst er dansk: kommentarer og docs. UI-tekst i `apps/admin/src/i18n/da.json` og `en.json`.
- Ikoner kun fra react-icons via `apps/admin/src/components/icons.tsx`.
- Ægthed er det vigtigste: fejler en redigering eller ægthedstjekket, bruges originalen. Et opslag går aldrig tabt på grund af et foto.
- Flux rører aldrig et foto med `has_people = true`.
- Tilladte redigeringer: fjerne en forstyrrende ting, udvide billedet til formatet, justere lys eller årstid.
- En person på et foto får aldrig navn, alder eller citat, og teksten antyder aldrig, at personen er kunde.
- Tests: én test pr. regel (PROJECT.md "Tests"), ikke én pr. funktion.
- Formatér ikke filer om. Kør ikke prettier på hele filer; match stilen i filen.

## Filer

| Fil | Ansvar |
|---|---|
| `packages/shared/src/stock-photos.ts` (ny) | Schemas, konstanter, `pickPhoto`, `resolvePhoto` |
| `packages/shared/src/stock-photos.test.ts` (ny) | Reglerne for valg og redigering |
| `packages/shared/src/social-posts.ts` | `AdminPostSchema` får `photoId` og `uneditedMediaUrl` |
| `packages/db/src/schema/social.ts` | Tabellen `stock_photos`, to nye kolonner på `posts` |
| `packages/db/drizzle/0087_stock_photos.sql` (genereres) | Migrationen |
| `apps/api/src/social/photos.service.ts` (ny) | Biblioteket og "Brug originalfoto" |
| `apps/api/src/social/photos.test.ts` (ny) | Api-reglerne |
| `apps/api/src/social/social.controller.ts`, `social.module.ts`, `social-storage.ts`, `social.service.ts` | Ruter, provider, sletning af fil, nye felter på opslag |
| `apps/worker/src/social/photos/describe.ts` (ny) | Haiku beskriver et foto |
| `apps/worker/src/social/photos/flux.ts` (ny) | Redigering hos Black Forest Labs |
| `apps/worker/src/social/photos/authenticity.ts` (ny) | Ægthedstjekket |
| `apps/worker/src/social/photos/library.ts` (ny) | Fotos, ugens udkast må vælge, og upload af redigerede fotos |
| `apps/worker/src/social/social.processor.ts` | Jobbet `DESCRIBE_PHOTO` |
| `apps/worker/src/social-drafts/*` | Prompt v8-felter, valg, redigering, render af to versioner |
| `apps/worker/src/social/video/compositions.tsx`, `render.ts` | `photoFocus` og fade fra tekstens side |
| `packages/prompts/src/social-drafts.ts`, `index.ts` | Prompt v8 og reglen om mennesker |
| `apps/worker/src/social-drafts/draft-check.ts` | Jevs femte spørgsmål |
| `packages/api-client/src/client.ts`, `hooks.tsx`, `query-keys.ts` | Kald og hooks |
| `apps/admin/src/routes/social-photos.tsx` (ny), `social.tsx`, `router.tsx`, `social-week.tsx`, i18n | Fotos-siden og knappen |
| `.env.schema`, `apps/worker/.env.schema` | `BFL_API_KEY` ind, `PEXELS_API_KEY` ud |
| `docs/MARKETING.md`, `RETENTION.md`, `BOOK_PIPELINE.md`, `DEPLOYMENT.md` | Docs |

Slettes: `apps/worker/src/social/photos/pexels.ts`, `photos/photo.ts`, `photos/unsplash.ts` (rester fra en forkastet tur).

---

### Opgave 1: Delte typer og reglerne for valg og redigering

**Filer:**
- Opret: `packages/shared/src/stock-photos.ts`
- Opret: `packages/shared/src/stock-photos.test.ts`
- Ret: `packages/shared/src/index.ts` (eksport)

**Interfaces:**
- Producerer: `StockPhotoSourceSchema`, `StockPhotoStatusSchema`, `PhotoFocusSchema` (+ typer), `STOCK_PHOTO_PREFIX = 'library/'`, `EDITED_PHOTO_PREFIX = 'library-edits/'`, `DESCRIBE_PHOTO = 'describe-photo'`, `PHOTO_REUSE_DAYS = 28`, `AdminStockPhotoSchema`, `AdminStockPhotoListSchema`, `CreateStockPhotoSchema`, `UpdateStockPhotoSchema`, `RequestPhotoUploadSchema`, `interface LibraryPhoto { id: string; url: string; hasPeople: boolean }`, `interface PhotoChoice { photo: LibraryPhoto; focus: PhotoFocus; edit: string }`, `pickPhoto(library, wanted): PhotoChoice | null`, `resolvePhoto(choice, deps): Promise<{ src: string; edited: boolean; rejected: boolean }>`.

- [ ] **Trin 1: Skriv de fejlende tests**

`packages/shared/src/stock-photos.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { pickPhoto, resolvePhoto, type LibraryPhoto } from './stock-photos';

const album: LibraryPhoto = { id: 'a', url: 'https://x/library/a.jpg', hasPeople: false };
const hands: LibraryPhoto = { id: 'h', url: 'https://x/library/h.jpg', hasPeople: true };

describe('valg af foto', () => {
  it('et id, der ikke er i biblioteket, giver intet foto', () => {
    expect(pickPhoto([album], { photoId: 'findes-ikke', photoFocus: 'left', photoEdit: '' })).toBeNull();
  });

  it('et foto med mennesker redigeres aldrig', () => {
    const choice = pickPhoto([hands], { photoId: 'h', photoFocus: 'right', photoEdit: 'remove the cup' });
    expect(choice?.edit).toBe('');
  });
});

describe('redigering', () => {
  it('bruger originalen, når ægthedstjekket afviser, eller redigeringen fejler', async () => {
    const choice = { photo: album, focus: 'center' as const, edit: 'warmer evening light' };
    const rejected = await resolvePhoto(choice, {
      edit: async () => 'https://x/library-edits/a.jpg',
      check: async () => false,
    });
    expect(rejected).toEqual({ src: album.url, edited: false, rejected: true });

    const failed = await resolvePhoto(choice, {
      edit: async () => {
        throw new Error('402');
      },
      check: vi.fn(),
    });
    expect(failed).toEqual({ src: album.url, edited: false, rejected: true });
  });
});
```

- [ ] **Trin 2: Kør testene og se dem fejle**

Kør: `pnpm --filter @storvify/shared exec vitest run src/stock-photos.test.ts`
Forventet: FAIL, "Cannot find module './stock-photos'".

- [ ] **Trin 3: Skriv koden**

`packages/shared/src/stock-photos.ts`:

```ts
import { z } from 'zod';

/**
 * Vores fotobibliotek (stock_photos): håndvalgte fotos, AI-udkastene lægger
 * bag teksten i grafikken (docs/superpowers/specs/2026-12-07-fotobibliotek-design.md).
 */
export const StockPhotoSourceSchema = z.enum(['pexels', 'unsplash', 'own', 'other']);
export type StockPhotoSource = z.infer<typeof StockPhotoSourceSchema>;

// describing: Claude er ved at beskrive fotoet. Kun ready kan vælges.
export const StockPhotoStatusSchema = z.enum(['describing', 'ready', 'archived']);
export type StockPhotoStatus = z.infer<typeof StockPhotoStatusSchema>;

/** Den del af fotoet, der skal ses, når det beskæres i grafikken. */
export const PhotoFocusSchema = z.enum(['left', 'center', 'right']);
export type PhotoFocus = z.infer<typeof PhotoFocusSchema>;

/** Mapperne i social-media-bucket'en: originalerne og Flux' redigeringer. */
export const STOCK_PHOTO_PREFIX = 'library/';
export const EDITED_PHOTO_PREFIX = 'library-edits/';

/** Jobbet i social-køen, hvor Claude beskriver et nyt foto. Data: { photoId }. */
export const DESCRIBE_PHOTO = 'describe-photo';

/** Et foto, et opslag har brugt inden for så mange dage, vælges ikke igen. */
export const PHOTO_REUSE_DAYS = 28;

export const AdminStockPhotoSchema = z.object({
  id: z.uuid(),
  url: z.string(),
  description: z.string(),
  hasPeople: z.boolean(),
  source: StockPhotoSourceSchema,
  sourceUrl: z.string().nullable(),
  status: StockPhotoStatusSchema,
  // Et opslag bruger fotoet; så kan det kun arkiveres, ikke slettes.
  inUse: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type AdminStockPhoto = z.infer<typeof AdminStockPhotoSchema>;

export const AdminStockPhotoListSchema = z.object({ items: z.array(AdminStockPhotoSchema) });
export type AdminStockPhotoList = z.infer<typeof AdminStockPhotoListSchema>;

/** Kun JPEG: admin laver PNG og WebP om før upload, som ved opslag. */
export const RequestPhotoUploadSchema = z.object({ mimeType: z.literal('image/jpeg') });
export type RequestPhotoUpload = z.infer<typeof RequestPhotoUploadSchema>;

export const CreateStockPhotoSchema = z.object({
  path: z.string().startsWith(STOCK_PHOTO_PREFIX),
  source: StockPhotoSourceSchema,
  sourceUrl: z.url().nullable(),
});
export type CreateStockPhoto = z.infer<typeof CreateStockPhotoSchema>;

export const UpdateStockPhotoSchema = z.object({
  description: z.string().trim().min(1).max(500),
  hasPeople: z.boolean(),
  source: StockPhotoSourceSchema,
  sourceUrl: z.url().nullable(),
  status: z.enum(['ready', 'archived']),
});
export type UpdateStockPhoto = z.infer<typeof UpdateStockPhotoSchema>;

/** Et foto, ugens udkast må vælge. */
export interface LibraryPhoto {
  id: string;
  url: string;
  hasPeople: boolean;
}

/** Claudes valg for et bud. edit er tom, når fotoet ikke skal redigeres. */
export interface PhotoChoice {
  photo: LibraryPhoto;
  focus: PhotoFocus;
  edit: string;
}

/**
 * Fotoet, et bud beder om. Et id, der ikke er i biblioteket, giver intet foto,
 * og et foto med mennesker redigeres aldrig (ingen AI-ansigter).
 */
export function pickPhoto(
  library: LibraryPhoto[],
  wanted: { photoId: string; photoFocus: string; photoEdit: string },
): PhotoChoice | null {
  const photo = library.find((p) => p.id === wanted.photoId);
  if (!photo) return null;
  return {
    photo,
    focus: PhotoFocusSchema.safeParse(wanted.photoFocus).data ?? 'center',
    edit: photo.hasPeople ? '' : wanted.photoEdit.trim(),
  };
}

/**
 * Fotoet, grafikken bruger. Redigeres kun, når Claude har bedt om det, og kun
 * når ægthedstjekket godkender. Ellers originalen; rejected siger, at en
 * redigering blev forsøgt og fravalgt (til beskeden i Google Chat).
 */
export async function resolvePhoto(
  choice: PhotoChoice,
  deps: {
    edit: (url: string, instruction: string) => Promise<string>;
    check: (original: string, edited: string, instruction: string) => Promise<boolean>;
  },
): Promise<{ src: string; edited: boolean; rejected: boolean }> {
  const original = { src: choice.photo.url, edited: false };
  if (!choice.edit) return { ...original, rejected: false };
  try {
    const edited = await deps.edit(choice.photo.url, choice.edit);
    if (await deps.check(choice.photo.url, edited, choice.edit)) return { src: edited, edited: true, rejected: false };
  } catch {
    // Fejler Flux eller tjekket, bruges originalen. Workeren logger selv.
  }
  return { ...original, rejected: true };
}
```

I `packages/shared/src/index.ts`, efter `export * from './social-posts';`:

```ts
export * from './stock-photos';
```

- [ ] **Trin 4: Kør testene**

Kør: `pnpm --filter @storvify/shared exec vitest run src/stock-photos.test.ts`
Forventet: PASS (3 tests).

- [ ] **Trin 5: Stop og mind udvikleren om at committe** (Claude committer ikke).

---

### Opgave 2: Tabellen og de nye kolonner

**Filer:**
- Ret: `packages/db/src/schema/social.ts`
- Ret: `packages/shared/src/social-posts.ts` (`AdminPostSchema`)
- Genereres: `packages/db/drizzle/0087_stock_photos.sql`

**Interfaces:**
- Forbruger: `StockPhotoSourceSchema`, `StockPhotoStatusSchema` fra opgave 1.
- Producerer: `stockPhotos` (Drizzle-tabel med `id, path, description, hasPeople, source, sourceUrl, status, createdBy, createdAt, updatedAt`), `posts.photoId`, `posts.uneditedMediaUrl`, og `AdminPost.photoId: string | null`, `AdminPost.uneditedMediaUrl: string | null`.

- [ ] **Trin 1: Tilføj tabellen**

I `packages/db/src/schema/social.ts`: tilføj `boolean` til importen fra `drizzle-orm/pg-core`, `StockPhotoSourceSchema, StockPhotoStatusSchema, type StockPhotoSource, type StockPhotoStatus` til importen fra `@storvify/shared`, og indsæt før `export const posts`:

```ts
/**
 * Vores fotobibliotek: håndvalgte fotos, AI-udkastene lægger bag teksten.
 * Filen ligger i social-media under library/. Kun api og worker læser og
 * skriver, så RLS er slået til uden policies.
 */
export const stockPhotos = pgTable(
  'stock_photos',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Stien i bucket'en (library/<uuid>.jpg).
    path: text().notNull(),
    // Hvad fotoet viser og stemningen. Tom, mens Claude beskriver.
    description: text().notNull().default(''),
    // Mennesker på fotoet. Så redigerer Flux det aldrig.
    hasPeople: boolean().notNull().default(false),
    source: text().$type<StockPhotoSource>().notNull(),
    // Fotoets side hos kilden, fx på Pexels (docs/MARKETING.md: gem kilden).
    sourceUrl: text(),
    status: text().$type<StockPhotoStatus>().notNull().default('describing'),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [
    check('stock_photos_source_check', oneOf('source', StockPhotoSourceSchema.options)),
    check('stock_photos_status_check', oneOf('status', StockPhotoStatusSchema.options)),
  ],
).enableRLS();
```

- [ ] **Trin 2: Tilføj kolonnerne på `posts`**

Efter `groupId: uuid(),` i `posts`:

```ts
    // Fotoet fra biblioteket, grafikken bygger på. Slettes fotoet, bliver
    // opslaget uden (grafikken er allerede renderet).
    photoId: uuid().references((): AnyPgColumn => stockPhotos.id, { onDelete: 'set null' }),
    // Grafikken med originalfotoet, når fotoet er redigeret med Flux, så
    // admin kan skifte tilbage. Null ellers.
    uneditedMediaUrl: text(),
```

- [ ] **Trin 3: Felterne i `AdminPostSchema`**

I `packages/shared/src/social-posts.ts`, efter `groupId: z.uuid().nullable(),` i `AdminPostSchema`:

```ts
  // Fotoet fra biblioteket, og grafikken med originalfotoet, hvis det er redigeret.
  photoId: z.uuid().nullable(),
  uneditedMediaUrl: z.string().nullable(),
```

I `apps/api/src/social/social.service.ts`, i `postColumns` efter `groupId: posts.groupId,`:

```ts
  photoId: posts.photoId,
  uneditedMediaUrl: posts.uneditedMediaUrl,
```

- [ ] **Trin 4: Generér migrationen (kør den ikke)**

Kør: `pnpm --filter @storvify/db generate --name stock_photos`
Forventet: `packages/db/drizzle/0087_stock_photos.sql` med `CREATE TABLE "stock_photos"` og to `ALTER TABLE "posts" ADD COLUMN`. Læs filen: den må kun tilføje, aldrig fjerne. Kør **ikke** `pnpm migrate`.

- [ ] **Trin 5: Typecheck**

Kør: `pnpm turbo typecheck --filter=@storvify/db --filter=@storvify/shared --filter=@storvify/api`
Forventet: grøn.

- [ ] **Trin 6: Stop og mind om commit.** Nævn, at migrationen venter på udviklerens ja.

---

### Opgave 3: Api'en for biblioteket og "Brug originalfoto"

**Filer:**
- Opret: `apps/api/src/social/photos.service.ts`
- Opret: `apps/api/src/social/photos.test.ts`
- Ret: `apps/api/src/social/social-storage.ts`, `social.controller.ts`, `social.module.ts`

**Interfaces:**
- Forbruger: `stockPhotos`, `posts.photoId`, `posts.uneditedMediaUrl` (opgave 2); schemas og `DESCRIBE_PHOTO`, `STOCK_PHOTO_PREFIX` (opgave 1).
- Producerer ruter under `admin/social`:
  - `GET photos` → `AdminStockPhotoList`
  - `POST photos/uploads` (body `RequestPhotoUpload`) → `SocialUpload` (stien under `library/`)
  - `POST photos` (body `CreateStockPhoto`) → `AdminStockPhoto`
  - `PATCH photos/:id` (body `UpdateStockPhoto`) → `AdminStockPhoto`
  - `DELETE photos/:id` → 204; 409, hvis et opslag bruger fotoet
  - `POST posts/:id/swap-photo` → `AdminPost`; 404, hvis opslaget er udgivet eller ikke har en redigeret version

- [ ] **Trin 1: Skriv de fejlende tests**

`apps/api/src/social/photos.test.ts` (samme PGlite-opsætning som `social.test.ts`):

```ts
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import { DESCRIBE_PHOTO } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { Queue } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PhotosService } from './photos.service';
import type { SocialStorage } from './social-storage';

vi.mock('varlock/env', () => ({ ENV: {} }));

const STAFF = '00000000-0000-4000-8000-000000000001';

let photos: PhotosService;
let db: Db;
let queue: { add: ReturnType<typeof vi.fn> };

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${STAFF}', 'os@example.com');
  `);
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  queue = { add: vi.fn() };
  const storage = {
    publicUrl: (path: string) => `https://cdn/${path}`,
    remove: vi.fn(),
  } as unknown as SocialStorage;
  photos = new PhotosService(db, storage, queue as unknown as Queue);
});

async function addPost(values: Partial<typeof schema.posts.$inferInsert>) {
  const [row] = await db
    .insert(schema.posts)
    .values({
      status: 'draft',
      scheduledAt: new Date(),
      platforms: ['instagram'],
      caption: 'Hej',
      mediaUrl: 'https://cdn/edited.jpg',
      mediaType: 'image',
      ...values,
    })
    .returning();
  return row!;
}

describe('fotobiblioteket', () => {
  it('et nyt foto venter på Claudes beskrivelse og lægges i køen', async () => {
    const photo = await photos.create(STAFF, { path: 'library/a.jpg', source: 'pexels', sourceUrl: null });
    expect(photo.status).toBe('describing');
    expect(queue.add).toHaveBeenCalledWith(DESCRIBE_PHOTO, { photoId: photo.id }, expect.anything());
  });

  it('et foto, et opslag bruger, kan kun arkiveres, ikke slettes', async () => {
    const photo = await photos.create(STAFF, { path: 'library/a.jpg', source: 'own', sourceUrl: null });
    await addPost({ photoId: photo.id });
    await expect(photos.remove(photo.id)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('brug originalfoto', () => {
  it('bytter grafikken, og afvises for et udgivet opslag', async () => {
    const draft = await addPost({ uneditedMediaUrl: 'https://cdn/original.jpg' });
    const swapped = await photos.swap(draft.id);
    expect(swapped.mediaUrl).toBe('https://cdn/original.jpg');
    expect(swapped.uneditedMediaUrl).toBe('https://cdn/edited.jpg');

    await db.update(schema.posts).set({ status: 'published' }).where(eq(schema.posts.id, draft.id));
    await expect(photos.swap(draft.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
```

- [ ] **Trin 2: Kør og se dem fejle**

Kør: `pnpm --filter @storvify/api exec vitest run src/social/photos.test.ts`
Forventet: FAIL, "Cannot find module './photos.service'".

- [ ] **Trin 3: Udvid `SocialStorage`**

I `apps/api/src/social/social-storage.ts`, tilføj i klassen:

```ts
  publicUrl(path: string): string {
    return this.bucket.getPublicUrl(path).data.publicUrl;
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.bucket.remove([path]);
    if (error) throw new Error(`Sletning fejlede: ${error.message}`);
  }
```

- [ ] **Trin 4: Skriv `PhotosService`**

`apps/api/src/social/photos.service.ts`:

```ts
import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { books, posts, socialCampaigns, stockPhotos, type Db } from '@storvify/db';
import {
  DESCRIBE_PHOTO,
  QUEUES,
  STOCK_PHOTO_PREFIX,
  type AdminPost,
  type AdminStockPhoto,
  type AdminStockPhotoList,
  type CreateStockPhoto,
  type RequestPhotoUpload,
  type SocialUpload,
  type UpdateStockPhoto,
} from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, desc, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { SocialStorage } from './social-storage';
import { postColumns, toPost } from './social.service';

/**
 * Fotobiblioteket i admin (stock_photos) og "Brug originalfoto" på et opslag.
 * Api'en laver ingen AI-kald: workeren beskriver et nyt foto (DESCRIBE_PHOTO).
 */
@Injectable()
export class PhotosService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly storage: SocialStorage,
    @InjectQueue(QUEUES.social) private readonly social: Queue,
  ) {}

  async list(): Promise<AdminStockPhotoList> {
    const rows = await this.db.select().from(stockPhotos).orderBy(desc(stockPhotos.createdAt));
    const used = await this.usedIds(rows.map((r) => r.id));
    return { items: rows.map((row) => this.toPhoto(row, used.has(row.id))) };
  }

  async requestUpload(_input: RequestPhotoUpload): Promise<SocialUpload> {
    const path = `${STOCK_PHOTO_PREFIX}${randomUUID()}.jpg`;
    const { token, publicUrl } = await this.storage.signedUpload(path);
    return { path, token, publicUrl, mediaType: 'image' };
  }

  async create(staffId: string, input: CreateStockPhoto): Promise<AdminStockPhoto> {
    const [row] = await this.db
      .insert(stockPhotos)
      .values({ path: input.path, source: input.source, sourceUrl: input.sourceUrl, createdBy: staffId })
      .returning();
    await this.social.add(DESCRIBE_PHOTO, { photoId: row!.id }, { removeOnComplete: true, attempts: 3 });
    return this.toPhoto(row!, false);
  }

  async update(id: string, input: UpdateStockPhoto): Promise<AdminStockPhoto> {
    const [row] = await this.db.update(stockPhotos).set(input).where(eq(stockPhotos.id, id)).returning();
    if (!row) throw new NotFoundException();
    return this.toPhoto(row, (await this.usedIds([id])).has(id));
  }

  // Et foto, et opslag bruger, arkiveres i stedet, så grafikken kan spores.
  async remove(id: string): Promise<void> {
    if ((await this.usedIds([id])).has(id)) throw new ConflictException('Fotoet bruges af et opslag');
    const [row] = await this.db.delete(stockPhotos).where(eq(stockPhotos.id, id)).returning();
    if (!row) throw new NotFoundException();
    await this.storage.remove(row.path);
  }

  /** Bytter grafikken med den med originalfotoet (og tilbage). Kun før udgivelsen. */
  async swap(postId: string): Promise<AdminPost> {
    const [post] = await this.db
      .select()
      .from(posts)
      .where(and(eq(posts.id, postId), ne(posts.status, 'published'), isNotNull(posts.uneditedMediaUrl)));
    if (!post) throw new NotFoundException();
    const other = post.uneditedMediaUrl!;
    // En carousel har fotoet på første slide.
    const carouselUrls = post.carouselUrls ? [other, ...post.carouselUrls.slice(1)] : null;
    await this.db
      .update(posts)
      .set({ mediaUrl: other, uneditedMediaUrl: post.mediaUrl, carouselUrls })
      .where(eq(posts.id, postId));
    const [row] = await this.db
      .select(postColumns)
      .from(posts)
      .leftJoin(books, eq(books.id, posts.bookId))
      .leftJoin(socialCampaigns, eq(socialCampaigns.id, posts.campaignId))
      .where(eq(posts.id, postId));
    return toPost(row!);
  }

  private async usedIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ id: posts.photoId })
      .from(posts)
      .where(inArray(posts.photoId, ids));
    return new Set(rows.map((r) => r.id!));
  }

  private toPhoto(row: typeof stockPhotos.$inferSelect, inUse: boolean): AdminStockPhoto {
    return {
      id: row.id,
      url: this.storage.publicUrl(row.path),
      description: row.description,
      hasPeople: row.hasPeople,
      source: row.source,
      sourceUrl: row.sourceUrl,
      status: row.status,
      inUse,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
```

Eksportér `postColumns` og `toPost` fra `social.service.ts` (sæt `export` foran begge), så listen over felter kun står ét sted (CLAUDE.md, DRY).

- [ ] **Trin 5: Ruter og modul**

I `social.controller.ts`: importér `PhotosService`, `CreateStockPhotoSchema`, `UpdateStockPhotoSchema`, `RequestPhotoUploadSchema` og typerne, tilføj `private readonly photos: PhotosService` i constructoren, og tilføj:

```ts
  @Get('photos')
  listPhotos(): Promise<AdminStockPhotoList> {
    return this.photos.list();
  }

  @Post('photos/uploads')
  uploadPhoto(@Body(new ZodValidationPipe(RequestPhotoUploadSchema)) input: RequestPhotoUpload): Promise<SocialUpload> {
    return this.photos.requestUpload(input);
  }

  @Post('photos')
  createPhoto(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateStockPhotoSchema)) input: CreateStockPhoto,
  ): Promise<AdminStockPhoto> {
    return this.photos.create(staffId, input);
  }

  @Patch('photos/:id')
  updatePhoto(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateStockPhotoSchema)) input: UpdateStockPhoto,
  ): Promise<AdminStockPhoto> {
    return this.photos.update(id, input);
  }

  @Delete('photos/:id')
  @HttpCode(204)
  removePhoto(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.photos.remove(id);
  }

  @Post('posts/:id/swap-photo')
  swapPhoto(@Param('id', ParseUUIDPipe) id: string): Promise<AdminPost> {
    return this.photos.swap(id);
  }
```

I `social.module.ts`: tilføj `PhotosService` til `providers`.

- [ ] **Trin 6: Kør testene**

Kør: `pnpm --filter @storvify/api exec vitest run src/social`
Forventet: PASS, også de eksisterende i `social.test.ts`.

- [ ] **Trin 7: Typecheck og lint**

Kør: `pnpm turbo typecheck --filter=@storvify/api && pnpm --filter @storvify/api exec eslint src/social`
Forventet: grøn.

- [ ] **Trin 8: Stop og mind om commit.**

---

### Opgave 4: Workeren beskriver nye fotos

**Filer:**
- Opret: `apps/worker/src/social/photos/describe.ts`
- Ret: `apps/worker/src/social/social.processor.ts`

**Interfaces:**
- Forbruger: `DESCRIBE_PHOTO`, `stockPhotos`, `parse` fra `apps/worker/src/ai/steps.ts` (med `haiku: true`).
- Producerer: `describePhoto(hooks: AiHooks, url: string): Promise<{ description: string; hasPeople: boolean }>`.

- [ ] **Trin 1: Skriv `describe.ts`**

```ts
import { z } from 'zod';
import { parse, type AiHooks } from '../../ai/steps';

const DescriptionSchema = z.object({
  description: z.string(),
  hasPeople: z.boolean(),
});

/**
 * Claude Haiku ser et nyt foto i biblioteket og foreslår beskrivelsen, som
 * Claude vælger fotos ud fra i ugens udkast, og om der er mennesker på det.
 * Den, der uploadede, kan rette begge dele i admin.
 */
export async function describePhoto(hooks: AiHooks, url: string): Promise<{ description: string; hasPeople: boolean }> {
  const { output } = await parse(hooks, 'photo_describe', DescriptionSchema, {
    haiku: true,
    maxTokens: 1000,
    system:
      'Du beskriver fotos til Storvifys fotobibliotek. Storvify laver bøger om et menneskes liv, og fotoene bruges som baggrund i opslag på Facebook og Instagram.',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'url', url } },
          {
            type: 'text',
            text: 'Beskriv fotoet på dansk i 1-2 korte sætninger: hvad det viser, lyset og stemningen, og hvor der er rolig plads til tekst (venstre, højre, top eller bund). hasPeople er true, hvis der er et menneske eller en del af et menneske (fx hænder) på fotoet.',
          },
        ],
      },
    ],
  });
  return { description: output.description.trim(), hasPeople: output.hasPeople };
}
```

- [ ] **Trin 2: Jobbet i `SocialProcessor`**

I `social.processor.ts`: importér `DESCRIBE_PHOTO` fra `@storvify/shared`, `aiUsage, stockPhotos` fra `@storvify/db`, `describePhoto` fra `./photos/describe` og `SOCIAL_MEDIA_BUCKET`. Øverst i `process`:

```ts
    if (job.name === DESCRIBE_PHOTO) return this.describe((job.data as { photoId: string }).photoId);
```

og tilføj metoden:

```ts
  // Et nyt foto i biblioteket: Claude foreslår beskrivelsen og om der er
  // mennesker på det, og så kan det vælges i ugens udkast.
  private async describe(photoId: string): Promise<void> {
    const [photo] = await this.db.select().from(stockPhotos).where(eq(stockPhotos.id, photoId));
    if (!photo || photo.status !== 'describing') return;
    const url = `${ENV.SUPABASE_URL}/storage/v1/object/public/${SOCIAL_MEDIA_BUCKET}/${photo.path}`;
    const { description, hasPeople } = await describePhoto(
      {
        before: async () => undefined,
        after: async (step, call) => {
          await this.db.insert(aiUsage).values({ bookId: null, step, ...call });
        },
      },
      url,
    );
    await this.db
      .update(stockPhotos)
      .set({ description, hasPeople, status: 'ready' })
      .where(eq(stockPhotos.id, photoId));
  }
```

(`ENV` importeres fra `varlock/env`, hvis den ikke allerede er det.)

- [ ] **Trin 3: Typecheck**

Kør: `pnpm --filter @storvify/worker typecheck`
Forventet: fejler stadig kun på `social/pexels` og `photos/unsplash.ts` (ryddes i opgave 6). Ingen nye fejl i `describe.ts` eller `social.processor.ts`.

- [ ] **Trin 4: Stop og mind om commit.** Ingen AI-kald er kørt; det første rigtige kald sker, når et foto uploades efter migrationen.

---

### Opgave 5: Flux og ægthedstjekket

**Filer:**
- Opret: `apps/worker/src/social/photos/flux.ts`
- Opret: `apps/worker/src/social/photos/authenticity.ts`
- Ret: `.env.schema`, `apps/worker/.env.schema`

**Interfaces:**
- Producerer: `editWithFlux(url: string, instruction: string): Promise<string>` (returnerer en offentlig URL i bucket'en under `library-edits/`), `looksAuthentic(hooks: AiHooks, original: string, edited: string, instruction: string): Promise<boolean>`.

- [ ] **Trin 1: Nøglen**

I rodens `.env.schema`: erstat hele Pexels-blokken (kommentaren og `PEXELS_API_KEY=`) med:

```
# Black Forest Labs (Flux): redigerer et foto fra biblioteket lidt, når
# Claude beder om det i ugens udkast. Får kun fotoet og instruksen, aldrig
# noget om kunderne. Betaling efter forbrug. EU-endpointet (api.eu.bfl.ai).
# @sensitive
BFL_API_KEY=infisical()
```

I `apps/worker/.env.schema`: erstat `PEXELS_API_KEY,` med `BFL_API_KEY,` i pick-listen.

- [ ] **Trin 2: `flux.ts`**

```ts
import { EDITED_PHOTO_PREFIX, SOCIAL_MEDIA_BUCKET } from '@storvify/shared';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { ENV } from 'varlock/env';

// FLUX.2 [pro], fast version, så resultatet ikke ændrer sig under os.
// EU-endpointet; svaret skal hentes fra polling_url (docs.bfl.ai).
const ENDPOINT = 'https://api.eu.bfl.ai/v1/flux-2-pro';
const POLL_MS = 1000;
const TIMEOUT_MS = 120_000;

// Rammen om Claudes instruks: ændr kun det beskrevne, intet nyt (ægthed).
const FRAME =
  'Edit this real photograph minimally. Change only this: {instruction}. Keep everything else exactly as it is: composition, subject, colors, textures, grain and photographic style. Do not add people, faces, text or logos. The result must look like an unedited real photo.';

const bucket = () =>
  createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(SOCIAL_MEDIA_BUCKET);

/**
 * Redigerer et foto med Flux og lægger resultatet i bucket'en under
 * library-edits/ (Flux' egne links udløber efter 10 minutter). Kaster ved
 * fejl; kaldet bruger så originalen (resolvePhoto).
 */
export async function editWithFlux(url: string, instruction: string): Promise<string> {
  const headers = { 'x-key': ENV.BFL_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' };
  const created = await fetch(ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: FRAME.replace('{instruction}', instruction),
      input_image: url,
      output_format: 'jpeg',
      safety_tolerance: 2,
      // Instruksen skal ikke pyntes: hellere for lidt end for meget.
      disable_pup: true,
    }),
  });
  if (!created.ok) throw new Error(`Flux HTTP ${created.status}`);
  const { polling_url } = (await created.json()) as { polling_url: string };

  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(POLL_MS);
    const poll = await fetch(polling_url, { headers });
    if (!poll.ok) throw new Error(`Flux poll HTTP ${poll.status}`);
    const result = (await poll.json()) as { status: string; result?: { sample: string } };
    if (result.status === 'Ready' && result.result) return save(result.result.sample);
    if (!['Pending', 'Reasoning', 'Generating'].includes(result.status)) throw new Error(`Flux: ${result.status}`);
  }
  throw new Error('Flux: timeout');
}

async function save(sample: string): Promise<string> {
  const image = await fetch(sample);
  if (!image.ok) throw new Error(`Flux result HTTP ${image.status}`);
  const path = `${EDITED_PHOTO_PREFIX}${randomUUID()}.jpg`;
  const storage = bucket();
  const { error } = await storage.upload(path, Buffer.from(await image.arrayBuffer()), { contentType: 'image/jpeg' });
  if (error) throw new Error(`Upload of edited photo failed: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}
```

- [ ] **Trin 3: `authenticity.ts`**

```ts
import { z } from 'zod';
import { parse, type AiHooks } from '../../ai/steps';

const VerdictSchema = z.object({
  onlyRequested: z.boolean(),
  looksReal: z.boolean(),
});

/**
 * Ægthedstjekket efter en Flux-redigering: Claude Haiku ser originalen og det
 * redigerede foto. Er der ændret mere end bedt om, eller ligner det AI, er
 * svaret false, og grafikken bruger originalen.
 */
export async function looksAuthentic(
  hooks: AiHooks,
  original: string,
  edited: string,
  instruction: string,
): Promise<boolean> {
  const { output } = await parse(hooks, 'photo_authenticity', VerdictSchema, {
    haiku: true,
    effort: 'medium',
    maxTokens: 1000,
    system:
      'Du kontrollerer redigerede fotos for Storvify. Ægthed er det vigtigste: et foto skal se ud som et rigtigt, uredigeret foto. Er du i tvivl, så svar false.',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Original:' },
          { type: 'image', source: { type: 'url', url: original } },
          { type: 'text', text: 'Redigeret:' },
          { type: 'image', source: { type: 'url', url: edited } },
          {
            type: 'text',
            text: `Instruksen var: "${instruction}". onlyRequested: er kun det, instruksen beder om, ændret, og er resten (motiv, komposition, farver, ting) det samme? looksReal: ser det redigerede foto stadig ægte ud, uden tegn på AI som forvrængede ting, plastikagtige flader, mærkelige hænder eller tekst, der ikke giver mening?`,
          },
        ],
      },
    ],
  });
  return output.onlyRequested && output.looksReal;
}
```

- [ ] **Trin 4: Typecheck af de nye filer**

Kør: `pnpm --filter @storvify/worker typecheck`
Forventet: ingen fejl i `flux.ts` eller `authenticity.ts` (resterne fra opgave 6 fejler stadig).

- [ ] **Trin 5: Stop og mind om commit.** Mind udvikleren om at lægge `BFL_API_KEY` i Infisical under Development og Production; workeren starter ikke uden.

---

### Opgave 6: Ugens udkast bruger biblioteket

**Filer:**
- Opret: `apps/worker/src/social/photos/library.ts`
- Slet: `apps/worker/src/social/photos/pexels.ts`, `photos/photo.ts`, `photos/unsplash.ts`
- Ret: `apps/worker/src/social-drafts/drafts.ts`, `social-drafts.processor.ts`, `draft-check.ts`
- Ret: `apps/worker/src/social/video/compositions.tsx`, `render.ts`
- Ret: `packages/prompts/src/social-drafts.ts`, `index.ts`

**Interfaces:**
- Forbruger: `pickPhoto`, `resolvePhoto`, `LibraryPhoto`, `PHOTO_REUSE_DAYS`, `PhotoFocus` (opgave 1); `editWithFlux`, `looksAuthentic` (opgave 5); `stockPhotos`, `posts.photoId`, `posts.uneditedMediaUrl` (opgave 2).
- Producerer: `libraryPhotos(db: Db): Promise<(LibraryPhoto & { description: string })[]>`; `SlideProps.photoFocus`, `ReelProps.photoFocus`; `renderSlide(props, photoId?: string)`, `renderReel(props, photoId?: string)`; `socialDraftsDaV8` med variablen `photos`.

- [ ] **Trin 1: Slet resterne**

```bash
rm apps/worker/src/social/photos/pexels.ts apps/worker/src/social/photos/photo.ts apps/worker/src/social/photos/unsplash.ts
```

- [ ] **Trin 2: `library.ts`**

```ts
import { posts, stockPhotos, type Db } from '@storvify/db';
import { PHOTO_REUSE_DAYS, SOCIAL_MEDIA_BUCKET, type LibraryPhoto } from '@storvify/shared';
import { and, eq, gte, isNotNull, notInArray } from 'drizzle-orm';
import { ENV } from 'varlock/env';

/**
 * Fotos, ugens udkast må vælge: klar, og ikke brugt af et opslag de sidste
 * PHOTO_REUSE_DAYS dage, så de samme fotos ikke går igen.
 */
export async function libraryPhotos(db: Db): Promise<(LibraryPhoto & { description: string })[]> {
  const since = new Date(Date.now() - PHOTO_REUSE_DAYS * 86_400_000);
  const recent = db
    .selectDistinct({ id: posts.photoId })
    .from(posts)
    .where(and(isNotNull(posts.photoId), gte(posts.scheduledAt, since)));
  const rows = await db
    .select({ id: stockPhotos.id, path: stockPhotos.path, hasPeople: stockPhotos.hasPeople, description: stockPhotos.description })
    .from(stockPhotos)
    .where(and(eq(stockPhotos.status, 'ready'), notInArray(stockPhotos.id, recent)));
  return rows.map((r) => ({
    id: r.id,
    url: `${ENV.SUPABASE_URL}/storage/v1/object/public/${SOCIAL_MEDIA_BUCKET}/${r.path}`,
    hasPeople: r.hasPeople,
    description: r.description,
  }));
}
```

- [ ] **Trin 3: Felterne i `DraftsSchema`**

I `apps/worker/src/social-drafts/drafts.ts`: erstat `photo`-feltet og dets kommentar med:

```ts
      // Fotoet fra biblioteket (id eller tom), den del, der skal ses, og evt.
      // en kort instruks til Flux. Fælles for begge udgaver (prompt v8).
      photoId: z.string(),
      photoFocus: z.string(),
      photoEdit: z.string(),
```

- [ ] **Trin 4: Grafikken: fokus og fade fra tekstens side**

I `compositions.tsx`: importér `type PhotoFocus` fra `@storvify/shared`. Tilføj `photoFocus: PhotoFocus;` efter `photo: string;` i både `SlideProps` og `ReelProps` (kommentar: `// Den del af fotoet, der ses; teksten står i den modsatte side.`). Erstat `Photo`:

```tsx
/**
 * Fotoet fylder hele billedet, beskåret om den del, der skal ses (focus), med
 * en fade i Storvifys bordeaux fra den anden side, hvor teksten står, så den
 * kan læses. Fotoet selv ændres ikke. scale giver en langsom zoom i en reel.
 */
function Photo({ src, focus, scale = 1 }: { src: string; focus: PhotoFocus; scale?: number }) {
  const position = { left: '25% 50%', center: '50% 50%', right: '75% 50%' }[focus];
  // Fra tekstens side (modsat focus); ved center fra bunden.
  const direction = { left: 'to left', center: 'to top', right: 'to right' }[focus];
  return (
    <AbsoluteFill>
      <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: position, scale: String(scale) }} />
      <AbsoluteFill style={{ background: `linear-gradient(${direction}, ${BORDEAUX}00 0%, ${BORDEAUX}88 45%, ${BORDEAUX}f0 100%)` }} />
    </AbsoluteFill>
  );
}
```

Ret de to kald: `<Photo src={photo} focus={photoFocus} />` i `Slide` og `<Photo src={photo} focus={photoFocus} scale={...} />` i `Reel` (destrukturér `photoFocus` i begge). `defaultProps` får `photoFocus: 'center'` i `Slide` og `Reel`.

I `render.ts`: `upload` og `renderSlide`/`renderReel` får `photoId?: string` i stedet for `number`, og filnavnet bliver `ai-${photoId ? `${photoId}-` : ''}${randomUUID()}.${ext}`. Ret kommentaren til: `// Kommer et foto fra biblioteket, står dets id i filnavnet, så kilden kan spores fra filen (docs/MARKETING.md).`

- [ ] **Trin 5: Prompt v8**

I `packages/prompts/src/social-drafts.ts`:

1. I `BRAND_BRAIN_DA`, tilføj sidst i listen "Regler:":

```
- En person på et foto er aldrig en kunde. Giv aldrig en person på et foto et navn, en alder eller et citat, og skriv aldrig noget, der antyder, at personen har brugt Storvify.
```

2. Tilføj `photos: string;` til `SocialDraftsVars`.

3. Omdøb `socialDraftsDaV7` til `socialDraftsDaV8`, sæt `version: 8`, og tilføj versionskommentaren:

```ts
// v8: fotoet vælges fra vores eget bibliotek (photoId), med fokus og evt. en
// lille redigering (photoEdit), i stedet for et søgeord. Reglen om mennesker
// på fotos.
```

4. Erstat afsnittet, der begynder med `Foto (photo):`, med:

```
Foto: vælg et foto fra vores bibliotek til billede, reel og første slide i en carousel (photoId), eller tom streng, hvis intet passer. Vælg et foto, der passer til opslagets stemning, og brug ikke samme foto til flere opslag. photoFocus er "left", "center" eller "right": den del af fotoet, der skal ses; teksten står i den modsatte side. photoEdit er tom streng, medmindre en lille rettelse gør fotoet klart bedre. Kun tre slags er tilladt, skrevet kort på engelsk: fjerne en forstyrrende ting ("remove the red mug on the left"), udvide billedet til formatet ("extend the background upwards") eller justere lys eller årstid ("warmer evening light", "light snow outside the window"). Aldrig noget nyt, og altid tom for et foto med mennesker. Ægthed er vigtigst: hellere ingen rettelse end en, der kan ses. Tom streng for audio.
```

5. I `render`, før `Vores seneste opslag`:

```
Fotos i biblioteket (vælg kun blandt disse):
${v.photos || '(ingen endnu)'}

```

6. I `packages/prompts/src/index.ts`: `socialDraftsDaV7` → `socialDraftsDaV8`.

- [ ] **Trin 6: Jevs femte spørgsmål**

I `apps/worker/src/social-drafts/draft-check.ts`, i `questions` efter `sensitive`:

```ts
      fakeCustomer: noul(
        'Antyder `post`, at en person på et foto eller i teksten er en kunde, eller giver det en person et navn, en alder eller et citat?',
        {
          true: 'Teksten giver en person navn, alder eller citat, eller siger, at personen har brugt Storvify.',
          false: 'Teksten taler generelt og knytter ingen bestemt person til Storvify.',
        },
      ),
```

og i `problems`: `...(fakeCustomer!.noul >= SURE ? ['antydede en kunde'] : []),` (destrukturér `fakeCustomer`). Et opslag med en bog med samtykke citerer uden navn efter brand-hjernen, så spørgsmålet rammer ikke dem.

- [ ] **Trin 7: Processoren**

I `social-drafts.processor.ts`:

1. Fjern `import { findPhoto, type Photo } from '../social/pexels';`. Importér `libraryPhotos` fra `../social/photos/library`, `editWithFlux` fra `../social/photos/flux`, `looksAuthentic` fra `../social/photos/authenticity`, og `pickPhoto, resolvePhoto, type PhotoChoice, type PhotoFocus` fra `@storvify/shared`. `socialDraftsDaV7` → `socialDraftsDaV8`.

2. Før `parse(...)`: `const photos = await libraryPhotos(this.db);` og i `render({...})`:

```ts
            photos: photos
              .map((p) => `- id ${p.id} (mennesker: ${p.hasPeople ? 'ja' : 'nej'}): ${p.description.replace(/\s+/g, ' ')}`)
              .join('\n'),
```

3. Ved tællerne: `let editsRejected = 0;`.

4. Erstat `const photo = await findPhoto(draft.photo);` med:

```ts
        // Samme foto til begge udgaver. Redigeres kun, hvis Claude bad om
        // det, fotoet er uden mennesker, og ægthedstjekket godkender.
        const choice = pickPhoto(photos, draft);
        const resolved = choice
          ? await resolvePhoto(choice, {
              edit: editWithFlux,
              check: (original, edited, instruction) => looksAuthentic(this.hooks(), original, edited, instruction),
            })
          : null;
        if (resolved?.rejected) {
          editsRejected++;
          this.logger.warn(`Photo edit for day ${day} ${slot} rejected; using the original`);
        }
```

5. I løkken over profiler:

```ts
          const media = await this.render(version, profile, choice, resolved?.src ?? null);
          // Er fotoet redigeret, også grafikken med originalen, så admin kan skifte.
          const unedited = resolved?.edited ? await this.render(version, profile, choice, choice!.photo.url) : null;
```

og i `insert(...).values({...})`: `photoId: choice?.photo.id ?? null,` og `uneditedMediaUrl: unedited?.mediaUrl ?? null,`.

6. `render`-metodens signatur bliver `(draft: Draft, profile: PostProfile, choice: PhotoChoice | null, src: string | null)`. Inde i den: `const photo = src ?? ''; const photoFocus: PhotoFocus = choice?.focus ?? 'center'; const photoId = choice?.photo.id;`. Reel: `renderReel({ headline: draft.headline, lines, photo, photoFocus }, photoId)`. Carousel: første slide `photo, photoFocus`, øvrige `photo: '', photoFocus`; `photoId` kun på første. Billede: `renderSlide({ headline, body, counter: '', light: false, photo, photoFocus }, photoId)`.

7. I beskeden til Google Chat: tilføj efter `sorted`:

```ts
    const edits = editsRejected > 0 ? ` ${editsRejected} fotoredigering(er) afvist af ægthedstjekket; originalen er brugt.` : '';
```

og sæt `${edits}` efter `${sorted}` i begge grene.

- [ ] **Trin 8: Typecheck, build og lint**

Kør: `pnpm turbo typecheck build --filter=@storvify/worker --filter=@storvify/prompts && pnpm --filter @storvify/worker exec eslint src/social-drafts src/social/photos src/social/video src/social/social.processor.ts`
Forventet: grøn. Workeren typechecker igen.

Kør: `grep -rn "pexels\|unsplash\|PEXELS" apps/worker/src .env.schema apps/worker/.env.schema`
Forventet: ingen træffere.

- [ ] **Trin 9: Stop og mind om commit.** Intet Claude-, Jev- eller Flux-kald er kørt.

---

### Opgave 7: Admin: Fotos-siden og "Brug originalfoto"

**Filer:**
- Ret: `packages/api-client/src/client.ts`, `hooks.tsx`, `query-keys.ts`
- Opret: `apps/admin/src/routes/social-photos.tsx`
- Ret: `apps/admin/src/routes/social.tsx` (fane), `apps/admin/src/router.tsx` (rute), `apps/admin/src/routes/social-week.tsx` (knap), `apps/admin/src/components/post-editor.tsx` (eksportér `toJpeg` og `CONVERT_TO_JPEG`), `apps/admin/src/components/icons.tsx` (evt. nyt ikon), `apps/admin/src/i18n/da.json`, `en.json`

Læs `docs/STYLEGUIDE.md` før koden (CLAUDE.md-trigger).

**Interfaces:**
- Forbruger: ruterne fra opgave 3, `AdminStockPhoto*`, `CreateStockPhoto`, `UpdateStockPhoto`.
- Producerer: `api.admin.social.photos()`, `uploadPhoto(input)`, `createPhoto(input)`, `updatePhoto(id, input)`, `deletePhoto(id)`, `swapPhoto(postId)`; hooks `useStockPhotos()`, `useChangeStockPhoto()` (`{ create, update, remove }`), `useSwapPhoto()`; query key `queryKeys.admin.socialPhotos = ['admin', 'social', 'photos']`.

- [ ] **Trin 1: Klient og hooks**

I `client.ts`, i `admin.social` efter `deleteCampaign`:

```ts
        photos: (): Promise<AdminStockPhotoList> => request(AdminStockPhotoListSchema, '/admin/social/photos'),
        uploadPhoto: (input: RequestPhotoUpload): Promise<SocialUpload> =>
          request(SocialUploadSchema, '/admin/social/photos/uploads', { method: 'POST', body: JSON.stringify(input) }),
        createPhoto: (input: CreateStockPhoto): Promise<AdminStockPhoto> =>
          request(AdminStockPhotoSchema, '/admin/social/photos', { method: 'POST', body: JSON.stringify(input) }),
        updatePhoto: (id: string, input: UpdateStockPhoto): Promise<AdminStockPhoto> =>
          request(AdminStockPhotoSchema, `/admin/social/photos/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
        deletePhoto: (id: string): Promise<undefined> =>
          request(z.undefined(), `/admin/social/photos/${id}`, { method: 'DELETE' }),
        swapPhoto: (postId: string): Promise<AdminPost> =>
          request(AdminPostSchema, `/admin/social/posts/${postId}/swap-photo`, { method: 'POST' }),
```

(Importér schemas og typer fra `@storvify/shared` øverst, som de andre.)

I `query-keys.ts` efter `socialCampaigns`: `socialPhotos: ['admin', 'social', 'photos'] as const,`.

I `hooks.tsx` efter `useGenerateDrafts`:

```ts
export function useStockPhotos() {
  const api = useApiClient();
  return useQuery({ queryKey: queryKeys.admin.socialPhotos, queryFn: () => api.admin.social.photos() });
}

export function useChangeStockPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialPhotos });
  return {
    create: useMutation({ mutationFn: (input: CreateStockPhoto) => api.admin.social.createPhoto(input), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: UpdateStockPhoto }) => api.admin.social.updatePhoto(id, input),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.admin.social.deletePhoto(id), onSuccess }),
  };
}

/** Skifter et opslags grafik mellem det redigerede foto og originalen. */
export function useSwapPhoto() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => api.admin.social.swapPhoto(postId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}
```

- [ ] **Trin 2: Fane og rute**

I `social.tsx`, i `tabs` efter kampagner: `{ to: '/social/photos', title: 'social.tab.photos', lead: 'social.photosLead' },`.
I `router.tsx`: importér `SocialPhotos` fra `./routes/social-photos` og tilføj efter kampagne-ruten: `{ path: '/social/photos', element: <SocialPhotos />, handle: { title: 'social.tab.photos' } },`.

- [ ] **Trin 3: Fotos-siden**

`apps/admin/src/routes/social-photos.tsx`. Eksportér `toJpeg` og `CONVERT_TO_JPEG` fra `post-editor.tsx` (tilføj `export` foran de to). Siden:

```tsx
import { useApiClient, useChangeStockPhoto, useStockPhotos } from '@storvify/api-client';
import { SOCIAL_MEDIA_BUCKET, StockPhotoSourceSchema, type AdminStockPhoto, type StockPhotoSource } from '@storvify/shared';
import { useRef, useState } from 'react';
import { Card } from '../components/card';
import { PlusIcon } from '../components/icons';
import { CONVERT_TO_JPEG, toJpeg } from '../components/post-editor';
import { RowsSkeleton } from '../components/skeleton';
import { LoadState } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { SocialHeader } from './social';

// Fotobiblioteket: fotos, AI-udkastene lægger bag teksten. Claude foreslår
// beskrivelsen og om der er mennesker på; den, der uploadede, retter.
export function SocialPhotos() {
  const { t } = useI18n();
  const api = useApiClient();
  const list = useStockPhotos();
  const { create } = useChangeStockPhoto();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<StockPhotoSource>('pexels');
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  async function upload(files: File[]) {
    setUploading(true);
    setFailed(false);
    try {
      for (const file of files) {
        if (file.type !== 'image/jpeg' && !CONVERT_TO_JPEG.includes(file.type)) continue;
        const body = file.type === 'image/jpeg' ? file : await toJpeg(file);
        const target = await api.admin.social.uploadPhoto({ mimeType: 'image/jpeg' });
        const { error } = await supabase.storage
          .from(SOCIAL_MEDIA_BUCKET)
          .uploadToSignedUrl(target.path, target.token, body, { contentType: 'image/jpeg' });
        if (error) throw error;
        await create.mutateAsync({ path: target.path, source, sourceUrl: null });
      }
    } catch {
      setFailed(true);
    } finally {
      setUploading(false);
    }
  }

  const items = (list.data?.items ?? []).filter((p) => showArchived || p.status !== 'archived');
  return (
    <div className="space-y-6">
      <SocialHeader
        action={
          <div className="flex items-center gap-2">
            <select className="select" value={source} onChange={(e) => setSource(e.target.value as StockPhotoSource)} aria-label={t('photos.source')}>
              {StockPhotoSourceSchema.options.map((s) => (
                <option key={s} value={s}>{t(`photos.sources.${s}`)}</option>
              ))}
            </select>
            <button type="button" className="btn btn-primary" disabled={uploading} onClick={() => input.current?.click()}>
              <PlusIcon className="size-[18px]" />
              {t(uploading ? 'photos.uploading' : 'photos.upload')}
            </button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload([...(e.target.files ?? [])])} />
          </div>
        }
      />
      {failed && <p className="text-error">{t('photos.uploadFailed')}</p>}
      <label className="flex items-center gap-2">
        <input type="checkbox" className="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        {t('photos.showArchived')}
      </label>
      <LoadState query={list} skeleton={<RowsSkeleton />}>
        {items.length === 0 ? (
          <p className="sv-muted py-6 text-center">{t('photos.empty')}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((photo) => (
              <PhotoCard key={photo.id} photo={photo} />
            ))}
          </div>
        )}
      </LoadState>
    </div>
  );
}

function PhotoCard({ photo }: { photo: AdminStockPhoto }) {
  const { t } = useI18n();
  const { update, remove } = useChangeStockPhoto();
  const [description, setDescription] = useState(photo.description);
  const [hasPeople, setHasPeople] = useState(photo.hasPeople);
  const [sourceUrl, setSourceUrl] = useState(photo.sourceUrl ?? '');
  const save = (status: 'ready' | 'archived') =>
    update.mutate({
      id: photo.id,
      input: { description: description.trim(), hasPeople, source: photo.source, sourceUrl: sourceUrl.trim() || null, status },
    });
  return (
    <Card title={t(`photos.sources.${photo.source}`)}>
      <img src={photo.url} alt={photo.description} className="aspect-[4/5] w-full rounded-lg object-cover" />
      {photo.status === 'describing' ? (
        <p className="sv-muted">{t('photos.describing')}</p>
      ) : (
        <div className="space-y-3">
          <textarea className="textarea w-full" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} aria-label={t('photos.description')} />
          <label className="flex items-center gap-2">
            <input type="checkbox" className="checkbox" checked={hasPeople} onChange={(e) => setHasPeople(e.target.checked)} />
            {t('photos.hasPeople')}
          </label>
          <input className="input w-full" type="url" value={sourceUrl} placeholder={t('photos.sourceUrl')} onChange={(e) => setSourceUrl(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={!description.trim() || update.isPending} onClick={() => save('ready')}>
              {t('photos.save')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => save(photo.status === 'archived' ? 'ready' : 'archived')}>
              {t(photo.status === 'archived' ? 'photos.restore' : 'photos.archive')}
            </button>
            {!photo.inUse && (
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => remove.mutate(photo.id)}>
                {t('photos.delete')}
              </button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
```

Tjek før brug: findes `supabase` i `apps/admin/src/lib/supabase` (som `post-editor.tsx` importerer den)? Brug samme import-sti som `post-editor.tsx`. Hvis `LoadState` har andre props end `query`/`skeleton`, så brug den, som `social-campaigns.tsx` gør. Stilen (knapper, kort) skal følge `social-campaigns.tsx` og `docs/STYLEGUIDE.md`.

- [ ] **Trin 4: "Brug originalfoto" i ugens visning**

I `social-week.tsx`: importér `useSwapPhoto`, `const swap = useSwapPhoto();`, og ved knapperne for et opslag (ved siden af afvis-knappen omkring linje 280), vis kun når `post.uneditedMediaUrl && post.status !== 'published'`:

```tsx
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={swap.isPending}
                            onClick={() => swap.mutate(post.id)}
                          >
                            {t('photos.swap')}
                          </button>
```

(Knappen skifter frem og tilbage, fordi api'en bytter de to.)

- [ ] **Trin 5: Tekster**

`da.json`:

```json
  "social.tab.photos": "Fotos",
  "social.photosLead": "Fotos, AI'en lægger bag teksten i udkastene. Claude foreslår beskrivelsen; ret den, hvis den rammer forkert.",
  "photos.upload": "Upload fotos",
  "photos.uploading": "Uploader…",
  "photos.uploadFailed": "Et foto kunne ikke uploades. Prøv igen.",
  "photos.source": "Kilde",
  "photos.sources.pexels": "Pexels",
  "photos.sources.unsplash": "Unsplash",
  "photos.sources.own": "Eget foto",
  "photos.sources.other": "Andet",
  "photos.sourceUrl": "Link til fotoet hos kilden",
  "photos.describing": "Claude beskriver fotoet…",
  "photos.description": "Beskrivelse",
  "photos.hasPeople": "Der er mennesker på fotoet",
  "photos.save": "Gem",
  "photos.archive": "Arkivér",
  "photos.restore": "Gendan",
  "photos.delete": "Slet",
  "photos.showArchived": "Vis arkiverede",
  "photos.empty": "Ingen fotos endnu. Upload de første.",
  "photos.swap": "Skift foto (redigeret/original)"
```

`en.json`:

```json
  "social.tab.photos": "Photos",
  "social.photosLead": "Photos the AI puts behind the text in drafts. Claude suggests the description; fix it if it's off.",
  "photos.upload": "Upload photos",
  "photos.uploading": "Uploading…",
  "photos.uploadFailed": "A photo couldn't be uploaded. Try again.",
  "photos.source": "Source",
  "photos.sources.pexels": "Pexels",
  "photos.sources.unsplash": "Unsplash",
  "photos.sources.own": "Own photo",
  "photos.sources.other": "Other",
  "photos.sourceUrl": "Link to the photo at the source",
  "photos.describing": "Claude is describing the photo…",
  "photos.description": "Description",
  "photos.hasPeople": "There are people in the photo",
  "photos.save": "Save",
  "photos.archive": "Archive",
  "photos.restore": "Restore",
  "photos.delete": "Delete",
  "photos.showArchived": "Show archived",
  "photos.empty": "No photos yet. Upload the first ones.",
  "photos.swap": "Switch photo (edited/original)"
```

Placér nøglerne ved de andre `social.*`-nøgler, i samme stil som filen.

- [ ] **Trin 6: Typecheck, build og lint**

Kør: `pnpm turbo typecheck build --filter=@storvify/admin --filter=@storvify/api-client && pnpm --filter @storvify/admin exec eslint src/routes/social-photos.tsx src/routes/social-week.tsx`
Forventet: grøn.

- [ ] **Trin 7: Se siden**

Panelet har ingen admin-session lokalt: tjek med den rigtige rute og en falsk api-klient (se hukommelsen "Admin-UI uden login"). Bekræft: fanen Fotos vises, tom liste viser teksten, og et kort med et foto viser beskrivelse, flueben og knapper. Tag et skærmbillede.

- [ ] **Trin 8: Stop og mind om commit.**

---

### Opgave 8: Docs

**Filer:**
- Ret: `docs/MARKETING.md`, `docs/RETENTION.md`, `docs/BOOK_PIPELINE.md`, `docs/DEPLOYMENT.md`

- [ ] **Trin 1: MARKETING.md**

Erstat Pexels-punktet under "Musik, skrifter, billeder og video" (det, der begynder med `Gem licensen eller kilden sammen med filen. Et foto fra Pexels`) med:

```
- Gem licensen eller kilden sammen med filen. Fotos i biblioteket (Marketing
  → Fotos) har kilde og evt. link; en grafik, AI'en har lavet med et foto,
  har fotoets id i filnavnet (`ai-<id>-…`).
- AI'ens grafik bruger kun fotos fra vores eget bibliotek. Styling (fade,
  beskæring, farvetone) sker i grafikken; fotoet selv ændres ikke. Flux må
  kun fjerne en forstyrrende ting, udvide billedet til formatet eller justere
  lys eller årstid, aldrig på et foto med mennesker. Et ægthedstjek afviser
  redigeringer, der ændrer for meget eller ligner AI; så bruges originalen.
  I admin kan man skifte tilbage til originalen.
- Mennesker på fotos er tilladt, men en person på et foto er aldrig en
  kunde: intet navn, ingen alder, intet citat, og teksten antyder det ikke.
```

- [ ] **Trin 2: RETENTION.md**

Erstat Pexels-rækken under "Tredjeparter" med:

```
| Black Forest Labs (Flux) | Et foto fra vores bibliotek og en kort instruks på engelsk, når Claude beder om en redigering. Aldrig noget om kunderne. EU-endpointet | Ingen persondata. Afklares: opbevaring hos dem |
```

og tilføj en række i tabellen over data (ved de andre social-tabeller):

```
| Fotobiblioteket | `stock_photos` (sti i `social-media`, beskrivelse, mennesker ja/nej, kilde og link, status, hvem af os der uploadede) og redigerede fotos under `library-edits/`. Fotoet sendes til Anthropic (beskrivelse og ægthedstjek) og evt. Black Forest Labs (redigering). Intet om kunderne | Til vi sletter det. Et foto i brug kan kun arkiveres | Ingen sletning; den af os, der uploadede, sættes til null ved sletning af kontoen | Ja |
```

Tilpas kolonnerne til tabellens faktiske overskrifter.

- [ ] **Trin 3: BOOK_PIPELINE.md**

I tabellen "Hvor Jev bruges": ret SoMe-rækken, så den nævner spørgsmålet om opdigtede kunder. Tilføj under tabellen en kort note:

```
SoMe-fotos: Claude Haiku (vision) beskriver nye fotos i biblioteket
(`photo_describe`) og ægthedstjekker Flux-redigeringer (`photo_authenticity`).
Flux (FLUX.2 [pro], Black Forest Labs) redigerer kun, når udkastet beder om
det. Se `docs/superpowers/specs/2026-12-07-fotobibliotek-design.md`.
```

- [ ] **Trin 4: DEPLOYMENT.md**

Tilføj `BFL_API_KEY` der, hvor workerens nøgler er beskrevet: "Black Forest Labs (bfl.ai), betaling efter forbrug; kun workeren."

- [ ] **Trin 5: Stop og mind om commit.**

---

### Opgave 9: Samlet verifikation

- [ ] **Trin 1: Alt grønt**

Kør:

```bash
pnpm turbo typecheck build --filter=@storvify/shared --filter=@storvify/db --filter=@storvify/api --filter=@storvify/worker --filter=@storvify/prompts --filter=@storvify/api-client --filter=@storvify/admin
```

```bash
pnpm --filter @storvify/shared test && pnpm --filter @storvify/api test
```

Forventet: alt grønt. Den eksisterende lint-fejl `_month` i `apps/api/src/costs/costs.service.ts` er gammel og ikke vores.

- [ ] **Trin 2: Rapportér til udvikleren, hvad der mangler**

- Migrationen `0087_stock_photos.sql` er genereret, ikke kørt. Den kræver udviklerens ja.
- `BFL_API_KEY` i Infisical (Development og Production).
- Første rigtige test: upload et foto (Haiku beskriver), og "Lav udkast nu" (Claude, Jev, evt. Flux og ægthedstjek). Koster penge; kun med ja.
- Intet er committet.

---

## Selvgennemgang (udført)

- Spec-dækning: bibliotek og admin-side (3, 7), beskrivelse ved upload (3, 4), valg i udkast og genbrugsgrænse (1, 6), styling uden AI (6), Flux og tilladte redigeringer (5, 6), ægthedstjek (1, 5), mennesker aldrig redigeret (1), "Brug originalfoto" (2, 3, 7), regel om mennesker i brand-hjernen og Jev (6), oprydning (6), nøgler (5), docs (8), tests (1, 3).
- Typer: `pickPhoto(library, { photoId, photoFocus, photoEdit })` kaldes med hele `draft`, der har de tre felter (opgave 6, trin 3). `resolvePhoto` returnerer `{ src, edited, rejected }`, brugt i opgave 6, trin 7. `renderSlide/renderReel(props, photoId?: string)` matcher id'er som uuid.
