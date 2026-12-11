# Bibliotek med logoer og elementer: implementeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grafikken til opslag bruger vores rigtige logovarianter og egne grafiske elementer på faste pladser, valgt af AI'en og sikret af koden, og admin får et Bibliotek med fanerne Fotos, Logoer og Elementer.

**Architecture:** En ny tabel `brand_assets` (logo eller element) med filer i `social-media` under `brand/`. Den rene funktion `brandFor` i `packages/shared` afgør, hvilken fil der står på hver plads ud fra AI'ens valg og baggrunden. Workeren giver Remotion-kompositionerne færdige URL'er (`logo`, `accent`, `backdrop`), og prompten får to nye lister og tre nye felter pr. bud.

**Tech Stack:** pnpm/turbo-monorepo, zod v4 (`packages/shared`), Drizzle + Supabase Postgres (`packages/db`), NestJS (`apps/api`, `apps/worker`), Remotion (`apps/worker/src/social/video`), React + TanStack Query + daisyUI (`apps/admin`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-bibliotek-logoer-elementer-design.md`

## Global Constraints

- **Claude committer og pusher aldrig** (PROJECT.md). Intet commit-trin; stop efter verifikation.
- Bliv på `main`. Ingen worktrees, ingen stash.
- **Kør aldrig `pnpm migrate`** eller noget mod databasen. Migrationen genereres og vises; udvikleren kører den.
- Ingen AI-kald, der koster penge (Claude, Jev, Flux). Grafikken tjekkes ved at rendere lokalt uden upload.
- Kommentarer og docs på dansk. UI-tekst kun i `apps/admin/src/i18n/da.json` og `en.json`.
- Ikoner kun via `apps/admin/src/components/icons.tsx` (react-icons).
- Statusser og typer som zod-enums i `packages/shared` med check-constraints (`packages/db/CLAUDE.md`). RLS slået til uden policies.
- Én test pr. regel (PROJECT.md). Ingen tests for pass-through, markup eller config.
- Omformatér ikke filer; ret kun det, opgaven kræver.
- Filer: PNG eller SVG med gennemsigtig baggrund, under `brand/` i `social-media`.
- Baggrund er mørk ved bordeaux eller foto og lys ved creme. `any` passer altid.
- Et ukendt, arkiveret eller forkert slags id ignoreres; et forslag fejler aldrig på grund af et logo eller element.

---

### Task 1: Typer og reglen `brandFor` i shared

**Files:**
- Create: `packages/shared/src/brand-assets.ts`
- Create: `packages/shared/src/brand-assets.test.ts`
- Modify: `packages/shared/src/index.ts` (tilføj `export * from './brand-assets';` efter `export * from './ai-drafts';`)

**Interfaces:**
- Produces: `BrandAssetKindSchema`, `BrandBackgroundSchema`, `BrandPlacementSchema`, `BrandAssetStatusSchema`, `BrandMimeTypeSchema`, `BRAND_ASSET_PREFIX`, `AdminBrandAssetSchema`/`AdminBrandAsset`, `AdminBrandAssetListSchema`/`AdminBrandAssetList`, `RequestBrandUploadSchema`/`RequestBrandUpload`, `CreateBrandAssetSchema`/`CreateBrandAsset`, `UpdateBrandAssetSchema`/`UpdateBrandAsset`, `BrandAsset`, `BrandChoice`, `SlideBackground`, `BrandProps`, `brandFor(assets, choice, background, withBackdrop)`.

- [ ] **Step 1: Skriv de fejlende tests**

`packages/shared/src/brand-assets.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { brandFor, CreateBrandAssetSchema, type BrandAsset } from './brand-assets';

const asset = (id: string, over: Partial<BrandAsset>): BrandAsset => ({
  id,
  url: `https://cdn/${id}.png`,
  kind: 'logo',
  background: 'any',
  placement: null,
  description: id,
  ...over,
});

describe('brandFor', () => {
  it('bruger AI\'ens logo, når det passer til baggrunden, ellers et, der gør, og ellers intet', () => {
    const light = asset('light', { background: 'dark' }); // lyst logo til mørk baggrund
    const dark = asset('dark', { background: 'light' }); // mørkt logo til lys baggrund
    const choice = { logoId: 'light', accentId: '', backdropId: '' };
    expect(brandFor([light, dark], choice, 'dark', false).logo).toBe(light.url);
    expect(brandFor([light, dark], choice, 'light', false).logo).toBe(dark.url);
    expect(brandFor([light], choice, 'light', false).logo).toBe('');
  });
});

describe('CreateBrandAssetSchema', () => {
  it('kræver placering på et element og ingen på et logo', () => {
    const base = {
      path: 'brand/00000000-0000-4000-8000-000000000000.png',
      description: 'Lille hjerte',
      background: 'any',
    };
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'element', placement: null }).success).toBe(false);
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'logo', placement: 'accent' }).success).toBe(false);
    expect(CreateBrandAssetSchema.safeParse({ ...base, kind: 'element', placement: 'accent' }).success).toBe(true);
  });
});
```

- [ ] **Step 2: Kør dem og se dem fejle**

Run: `pnpm --filter @storvify/shared exec vitest run src/brand-assets.test.ts`
Expected: FAIL (modulet `./brand-assets` findes ikke).

- [ ] **Step 3: Skriv modulet**

`packages/shared/src/brand-assets.ts`:

```ts
import { z } from 'zod';

/**
 * Logoer og grafiske elementer i biblioteket (brand_assets), som grafikken
 * bruger på faste pladser (docs/superpowers/specs/2026-12-07-bibliotek-logoer-elementer-design.md).
 */
export const BrandAssetKindSchema = z.enum(['logo', 'element']);
export type BrandAssetKind = z.infer<typeof BrandAssetKindSchema>;

// Baggrunden, filen kan ses på. any passer på begge.
export const BrandBackgroundSchema = z.enum(['light', 'dark', 'any']);
export type BrandBackground = z.infer<typeof BrandBackgroundSchema>;

// Kun elementer: accent er lille og står, hvor den koralfarvede streg står;
// backdrop er stort og svagt bag teksten.
export const BrandPlacementSchema = z.enum(['accent', 'backdrop']);
export type BrandPlacement = z.infer<typeof BrandPlacementSchema>;

export const BrandAssetStatusSchema = z.enum(['ready', 'archived']);
export type BrandAssetStatus = z.infer<typeof BrandAssetStatusSchema>;

/** PNG eller SVG med gennemsigtig baggrund. */
export const BrandMimeTypeSchema = z.enum(['image/png', 'image/svg+xml']);
export type BrandMimeType = z.infer<typeof BrandMimeTypeSchema>;

/** Mappen i social-media-bucket'en. */
export const BRAND_ASSET_PREFIX = 'brand/';

export const AdminBrandAssetSchema = z.object({
  id: z.uuid(),
  kind: BrandAssetKindSchema,
  url: z.string(),
  description: z.string(),
  background: BrandBackgroundSchema,
  placement: BrandPlacementSchema.nullable(),
  status: BrandAssetStatusSchema,
  createdAt: z.iso.datetime(),
});
export type AdminBrandAsset = z.infer<typeof AdminBrandAssetSchema>;

export const AdminBrandAssetListSchema = z.object({ items: z.array(AdminBrandAssetSchema) });
export type AdminBrandAssetList = z.infer<typeof AdminBrandAssetListSchema>;

export const RequestBrandUploadSchema = z.object({ mimeType: BrandMimeTypeSchema });
export type RequestBrandUpload = z.infer<typeof RequestBrandUploadSchema>;

// Et logo har ingen placering; et element skal have en.
const placementFitsKind = (v: { kind?: BrandAssetKind; placement: BrandPlacement | null }) =>
  v.kind === undefined || (v.kind === 'logo') === (v.placement === null);

export const CreateBrandAssetSchema = z
  .object({
    // Kun stien, api'en selv har udstedt: brand/<uuid>.png eller .svg.
    path: z.string().regex(new RegExp(`^${BRAND_ASSET_PREFIX}[0-9a-f-]{36}\\.(png|svg)$`)),
    kind: BrandAssetKindSchema,
    description: z.string().trim().min(1).max(300),
    background: BrandBackgroundSchema,
    placement: BrandPlacementSchema.nullable(),
  })
  .refine(placementFitsKind, { path: ['placement'] });
export type CreateBrandAsset = z.infer<typeof CreateBrandAssetSchema>;

// Slags kan ikke ændres; api'en tjekker placeringen mod rækkens slags.
export const UpdateBrandAssetSchema = z.object({
  description: z.string().trim().min(1).max(300),
  background: BrandBackgroundSchema,
  placement: BrandPlacementSchema.nullable(),
  status: BrandAssetStatusSchema,
});
export type UpdateBrandAsset = z.infer<typeof UpdateBrandAssetSchema>;

/** En fil, grafikken må bruge (status ready). */
export interface BrandAsset {
  id: string;
  url: string;
  kind: BrandAssetKind;
  background: BrandBackground;
  placement: BrandPlacement | null;
  description: string;
}

/** Claudes valg for et bud. Tom streng: intet valgt. */
export interface BrandChoice {
  logoId: string;
  accentId: string;
  backdropId: string;
}

export type SlideBackground = 'light' | 'dark';

/** URL'erne, grafikken lægger på pladserne. Tom streng: pladsen er tom. */
export interface BrandProps extends Record<string, unknown> {
  logo: string;
  accent: string;
  backdrop: string;
}

/**
 * Filerne på pladserne for én baggrund. Logoet er Claudes valg, når det kan
 * ses på baggrunden, ellers det første logo, der kan; findes intet, står
 * teksten "Storvify". Et element bruges kun, når det har den rigtige
 * placering og passer til baggrunden. Backdrop kun, når withBackdrop.
 */
export function brandFor(
  assets: BrandAsset[],
  choice: BrandChoice,
  background: SlideBackground,
  withBackdrop: boolean,
): BrandProps {
  const fits = (a: BrandAsset) => a.background === 'any' || a.background === background;
  const logos = assets.filter((a) => a.kind === 'logo' && fits(a));
  const logo = logos.find((a) => a.id === choice.logoId) ?? logos[0];
  const element = (id: string, placement: BrandPlacement) =>
    assets.find((a) => a.id === id && a.kind === 'element' && a.placement === placement && fits(a))?.url ?? '';
  return {
    logo: logo?.url ?? '',
    accent: element(choice.accentId, 'accent'),
    backdrop: withBackdrop ? element(choice.backdropId, 'backdrop') : '',
  };
}
```

- [ ] **Step 4: Kør testene**

Run: `pnpm --filter @storvify/shared exec vitest run src/brand-assets.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Typecheck og build shared** (andre pakker bruger `dist`)

Run: `pnpm --filter @storvify/shared exec tsc --noEmit -p . && pnpm --filter @storvify/shared build`
Expected: ingen fejl.

---

### Task 2: Tabellen `brand_assets` og migrationen

**Files:**
- Modify: `packages/db/src/schema/social.ts` (efter `stockPhotos`)
- Create (genereret): `packages/db/drizzle/0090_brand_assets.sql` og `packages/db/drizzle/meta/*`

**Interfaces:**
- Consumes: `BrandAssetKindSchema`, `BrandBackgroundSchema`, `BrandPlacementSchema`, `BrandAssetStatusSchema` og typerne fra Task 1.
- Produces: `brandAssets` (Drizzle-tabel), eksporteret fra `@storvify/db`.

- [ ] **Step 1: Tilføj tabellen**

Tilføj importerne `BrandAssetKindSchema`, `BrandAssetStatusSchema`, `BrandBackgroundSchema`, `BrandPlacementSchema`, `type BrandAssetKind`, `type BrandAssetStatus`, `type BrandBackground`, `type BrandPlacement` i `@storvify/shared`-importen øverst (alfabetisk, som de andre). Indsæt efter `stockPhotos`:

```ts
/**
 * Logoer og grafiske elementer, grafikken bruger på faste pladser. Filen
 * ligger i social-media under brand/. Kun api og worker læser og skriver, så
 * RLS er slået til uden policies.
 */
export const brandAssets = pgTable(
  'brand_assets',
  {
    id: uuid().primaryKey().defaultRandom(),
    kind: text().$type<BrandAssetKind>().notNull(),
    // Stien i bucket'en (brand/<uuid>.png eller .svg).
    path: text().notNull(),
    // Skrevet af den, der uploader. Claude vælger ud fra den.
    description: text().notNull(),
    // Baggrunden, filen kan ses på: light, dark eller any.
    background: text().$type<BrandBackground>().notNull(),
    // Kun elementer: accent eller backdrop. null for et logo.
    placement: text().$type<BrandPlacement>(),
    status: text().$type<BrandAssetStatus>().notNull().default('ready'),
    createdBy: uuid().references(() => authUsers.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('brand_assets_kind_check', oneOf('kind', BrandAssetKindSchema.options)),
    check('brand_assets_background_check', oneOf('background', BrandBackgroundSchema.options)),
    check('brand_assets_placement_check', sql`${t.placement} is null or ${oneOf('placement', BrandPlacementSchema.options)}`),
    check('brand_assets_status_check', oneOf('status', BrandAssetStatusSchema.options)),
    check('brand_assets_placement_kind_check', sql`(${t.kind} = 'logo') = (${t.placement} is null)`),
  ],
).enableRLS();
```

Tjek først signaturen på `oneOf` i `packages/db/src/schema/columns.ts`. Returnerer den et `SQL`, der kan indlejres i `sql\`\``, virker linjen ovenfor. Ellers skriv placeringstjekket som `sql\`${t.placement} is null or ${t.placement} in ('accent', 'backdrop')\``.

- [ ] **Step 2: Generér migrationen**

Run: `pnpm --filter @storvify/db generate --name=brand_assets`
Expected: en ny fil `packages/db/drizzle/0090_brand_assets.sql` (nummeret kan være højere, hvis en anden session har lavet en). Den skal kun indeholde `CREATE TABLE "brand_assets"`, `ALTER TABLE … ENABLE ROW LEVEL SECURITY`, check-constraints og fremmednøglen til `auth.users`. Står der andet (fx ændringer i andre tabeller), så stop og rapportér det.

- [ ] **Step 3: Typecheck og build db**

Run: `pnpm --filter @storvify/db exec tsc --noEmit -p . && pnpm --filter @storvify/db build`
Expected: ingen fejl.

Kør **ikke** `pnpm migrate`. Rapportér SQL'en, så udvikleren kan læse den.

---

### Task 3: Api-ruter til logoer og elementer

**Files:**
- Create: `apps/api/src/social/brand-assets.service.ts`
- Modify: `apps/api/src/social/social.controller.ts`
- Modify: `apps/api/src/social/social.module.ts` (tilføj `BrandAssetsService` til `providers`)

**Interfaces:**
- Consumes: `brandAssets` (Task 2), skemaerne fra Task 1, `SocialStorage` (`signedUpload`, `publicUrl`), `UserId`-decoratoren som ved `createPhoto`.
- Produces: `GET /admin/social/brand-assets` → `AdminBrandAssetList`, `POST /admin/social/brand-assets/uploads` (`RequestBrandUpload`) → `SocialUpload`, `POST /admin/social/brand-assets` (`CreateBrandAsset`) → `AdminBrandAsset`, `PATCH /admin/social/brand-assets/:id` (`UpdateBrandAsset`) → `AdminBrandAsset`.

- [ ] **Step 1: Servicen**

`apps/api/src/social/brand-assets.service.ts`:

```ts
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { brandAssets, type Db } from '@storvify/db';
import {
  BRAND_ASSET_PREFIX,
  type AdminBrandAsset,
  type AdminBrandAssetList,
  type CreateBrandAsset,
  type RequestBrandUpload,
  type SocialUpload,
  type UpdateBrandAsset,
} from '@storvify/shared';
import { desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DB } from '../db/db.module';
import { SocialStorage } from './social-storage';

/**
 * Logoer og grafiske elementer i biblioteket (brand_assets). Admin uploader
 * direkte til Storage med en signeret URL; den, der uploader, skriver
 * beskrivelsen, så der er ingen AI-kald.
 */
@Injectable()
export class BrandAssetsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly storage: SocialStorage,
  ) {}

  async list(): Promise<AdminBrandAssetList> {
    const rows = await this.db.select().from(brandAssets).orderBy(desc(brandAssets.createdAt));
    return { items: rows.map((row) => this.toAsset(row)) };
  }

  async requestUpload(input: RequestBrandUpload): Promise<SocialUpload> {
    const ext = input.mimeType === 'image/png' ? 'png' : 'svg';
    const path = `${BRAND_ASSET_PREFIX}${randomUUID()}.${ext}`;
    const { token, publicUrl } = await this.storage.signedUpload(path);
    return { path, token, publicUrl, mediaType: 'image' };
  }

  async create(staffId: string, input: CreateBrandAsset): Promise<AdminBrandAsset> {
    const [row] = await this.db
      .insert(brandAssets)
      .values({ ...input, createdBy: staffId })
      .returning();
    return this.toAsset(row!);
  }

  async update(id: string, input: UpdateBrandAsset): Promise<AdminBrandAsset> {
    const [current] = await this.db.select().from(brandAssets).where(eq(brandAssets.id, id));
    if (!current) throw new NotFoundException();
    // Et logo har ingen placering; et element skal have en.
    if ((current.kind === 'logo') !== (input.placement === null)) throw new BadRequestException('Forkert placering');
    const [row] = await this.db.update(brandAssets).set(input).where(eq(brandAssets.id, id)).returning();
    return this.toAsset(row!);
  }

  private toAsset(row: typeof brandAssets.$inferSelect): AdminBrandAsset {
    return {
      id: row.id,
      kind: row.kind,
      url: this.storage.publicUrl(row.path),
      description: row.description,
      background: row.background,
      placement: row.placement,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
```

Tjek at `SocialUpload` har netop felterne `path`, `token`, `publicUrl` og `mediaType` (se `PhotosService.requestUpload`).

- [ ] **Step 2: Ruterne i controlleren**

Importér `CreateBrandAssetSchema`, `RequestBrandUploadSchema`, `UpdateBrandAssetSchema` og typerne `AdminBrandAsset`, `AdminBrandAssetList`, `CreateBrandAsset`, `RequestBrandUpload`, `UpdateBrandAsset` fra `@storvify/shared` og `BrandAssetsService` fra `./brand-assets.service`. Tilføj `private readonly brand: BrandAssetsService` i constructoren. Indsæt efter `removePhoto`, med samme decoratorer som fotoruterne (se hvordan `createPhoto` får `staffId`):

```ts
  @Get('brand-assets')
  listBrandAssets(): Promise<AdminBrandAssetList> {
    return this.brand.list();
  }

  @Post('brand-assets/uploads')
  uploadBrandAsset(@Body(new ZodValidationPipe(RequestBrandUploadSchema)) input: RequestBrandUpload): Promise<SocialUpload> {
    return this.brand.requestUpload(input);
  }

  @Post('brand-assets')
  createBrandAsset(
    @UserId() staffId: string,
    @Body(new ZodValidationPipe(CreateBrandAssetSchema)) input: CreateBrandAsset,
  ): Promise<AdminBrandAsset> {
    return this.brand.create(staffId, input);
  }

  @Patch('brand-assets/:id')
  updateBrandAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateBrandAssetSchema)) input: UpdateBrandAsset,
  ): Promise<AdminBrandAsset> {
    return this.brand.update(id, input);
  }
```

Brug præcis den decorator til `staffId`, som `createPhoto` bruger (læs linje 98-104 i controlleren).

- [ ] **Step 3: Verificér**

Run: `pnpm --filter @storvify/api exec tsc --noEmit -p . && pnpm --filter @storvify/api lint`
Expected: ingen fejl. Ingen ny test (CRUD uden logik; reglen om placering er testet i Task 1 og ligger også som check i databasen).

---

### Task 4: api-client

**Files:**
- Modify: `packages/api-client/src/client.ts` (efter `swapPhoto`, ca. linje 747)
- Modify: `packages/api-client/src/query-keys.ts` (efter `socialPhotos`, linje 74)
- Modify: `packages/api-client/src/hooks.tsx` (efter `useChangeStockPhoto`)

**Interfaces:**
- Consumes: ruterne fra Task 3, skemaerne fra Task 1.
- Produces: `api.admin.social.brandAssets()`, `uploadBrandAsset(input)`, `createBrandAsset(input)`, `updateBrandAsset(id, input)`, `queryKeys.admin.socialBrandAssets`, `useBrandAssets()`, `useChangeBrandAsset()` → `{ create, update }`.

- [ ] **Step 1: Klienten**

Importér `AdminBrandAssetListSchema`, `AdminBrandAssetSchema` og typerne `AdminBrandAsset`, `AdminBrandAssetList`, `CreateBrandAsset`, `RequestBrandUpload`, `UpdateBrandAsset`. Tilføj efter `swapPhoto`:

```ts
        brandAssets: (): Promise<AdminBrandAssetList> =>
          request(AdminBrandAssetListSchema, '/admin/social/brand-assets'),
        uploadBrandAsset: (input: RequestBrandUpload): Promise<SocialUpload> =>
          request(SocialUploadSchema, '/admin/social/brand-assets/uploads', { method: 'POST', body: JSON.stringify(input) }),
        createBrandAsset: (input: CreateBrandAsset): Promise<AdminBrandAsset> =>
          request(AdminBrandAssetSchema, '/admin/social/brand-assets', { method: 'POST', body: JSON.stringify(input) }),
        updateBrandAsset: (id: string, input: UpdateBrandAsset): Promise<AdminBrandAsset> =>
          request(AdminBrandAssetSchema, `/admin/social/brand-assets/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
```

- [ ] **Step 2: Nøgle og hooks**

`query-keys.ts`, efter `socialPhotos`:

```ts
    socialBrandAssets: ['admin', 'social', 'brand-assets'] as const,
```

`hooks.tsx` (importér `CreateBrandAsset` og `UpdateBrandAsset` som typer ved siden af `CreateStockPhoto`):

```ts
export function useBrandAssets() {
  const api = useApiClient();
  return useQuery({
    queryKey: queryKeys.admin.socialBrandAssets,
    queryFn: () => api.admin.social.brandAssets(),
  });
}

export function useChangeBrandAsset() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.socialBrandAssets });
  return {
    create: useMutation({ mutationFn: (input: CreateBrandAsset) => api.admin.social.createBrandAsset(input), onSuccess }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: UpdateBrandAsset }) => api.admin.social.updateBrandAsset(id, input),
      onSuccess,
    }),
  };
}
```

Tjek at `useBrandAssets` og `useChangeBrandAsset` eksporteres fra pakkens indgang på samme måde som `useStockPhotos`.

- [ ] **Step 3: Verificér**

Run: `pnpm --filter @storvify/api-client exec tsc --noEmit -p . && pnpm --filter @storvify/api-client build`
Expected: ingen fejl.

---

### Task 5: Admin: Bibliotek med fanerne Fotos, Logoer og Elementer

**Files:**
- Create: `apps/admin/src/routes/library.tsx` (fanerne og siden for Logoer/Elementer)
- Modify: `apps/admin/src/routes/social-photos.tsx` (overskriften bliver Bibliotek + faner)
- Modify: `apps/admin/src/router.tsx`
- Modify: `apps/admin/src/components/sidebar.tsx`
- Modify: `apps/admin/src/i18n/da.json`, `apps/admin/src/i18n/en.json`

**Interfaces:**
- Consumes: `useBrandAssets`, `useChangeBrandAsset`, `useApiClient` (Task 4), `BrandBackgroundSchema`, `BrandPlacementSchema`, `SOCIAL_MEDIA_BUCKET`, `type AdminBrandAsset`, `type BrandAssetKind` (Task 1).
- Produces: ruterne `/marketing/library` (Fotos), `/marketing/library/logos`, `/marketing/library/elements`; `/marketing/photos` sender videre til `/marketing/library`.

- [ ] **Step 1: i18n**

`da.json` (ved siden af `nav.photos`; behold `nav.photos`, fanen Fotos bruger den):

```json
  "nav.library": "Bibliotek",
  "library.tabs": "Bibliotekets faner",
  "library.tab.photos": "Fotos",
  "library.tab.logos": "Logoer",
  "library.tab.elements": "Elementer",
  "library.logosLead": "Varianter af vores logo. AI'en vælger en, og grafikken bruger altid en, der kan ses på baggrunden.",
  "library.elementsLead": "Grafiske elementer, AI'en kan sætte på faste pladser: accent øverst eller backdrop bag teksten.",
  "library.upload": "Upload filer",
  "library.uploading": "Uploader…",
  "library.uploadFailed": "En fil kunne ikke uploades. Prøv igen.",
  "library.fileHint": "PNG eller SVG med gennemsigtig baggrund.",
  "library.description": "Beskrivelse",
  "library.background": "Baggrund",
  "library.background.light": "Lys baggrund",
  "library.background.dark": "Mørk baggrund",
  "library.background.any": "Begge",
  "library.placement": "Placering",
  "library.placement.accent": "Accent (lille, øverst)",
  "library.placement.backdrop": "Backdrop (stort, bag teksten)",
  "library.chooseFiles": "Vælg filer",
  "library.cancel": "Annullér",
  "library.save": "Gem",
  "library.edit": "Ret",
  "library.archive": "Arkivér",
  "library.restore": "Gendan",
  "library.archived": "Arkiveret",
  "library.showArchived": "Vis arkiverede",
  "library.emptyLogos": "Ingen logoer endnu. Upload de første.",
  "library.emptyElements": "Ingen elementer endnu. Upload de første."
```

`en.json` med samme nøgler:

```json
  "nav.library": "Library",
  "library.tabs": "Library tabs",
  "library.tab.photos": "Photos",
  "library.tab.logos": "Logos",
  "library.tab.elements": "Elements",
  "library.logosLead": "Variants of our logo. The AI picks one, and the graphic always uses one that shows on the background.",
  "library.elementsLead": "Graphic elements the AI can put in fixed places: an accent at the top or a backdrop behind the text.",
  "library.upload": "Upload files",
  "library.uploading": "Uploading…",
  "library.uploadFailed": "A file couldn't be uploaded. Try again.",
  "library.fileHint": "PNG or SVG with a transparent background.",
  "library.description": "Description",
  "library.background": "Background",
  "library.background.light": "Light background",
  "library.background.dark": "Dark background",
  "library.background.any": "Both",
  "library.placement": "Placement",
  "library.placement.accent": "Accent (small, at the top)",
  "library.placement.backdrop": "Backdrop (large, behind the text)",
  "library.chooseFiles": "Choose files",
  "library.cancel": "Cancel",
  "library.save": "Save",
  "library.edit": "Edit",
  "library.archive": "Archive",
  "library.restore": "Restore",
  "library.archived": "Archived",
  "library.showArchived": "Show archived",
  "library.emptyLogos": "No logos yet. Upload the first ones.",
  "library.emptyElements": "No elements yet. Upload the first ones."
```

- [ ] **Step 2: Fanerne og siden**

`apps/admin/src/routes/library.tsx`:

```tsx
import { useApiClient, useBrandAssets, useChangeBrandAsset } from '@storvify/api-client';
import {
  BrandBackgroundSchema,
  BrandPlacementSchema,
  SOCIAL_MEDIA_BUCKET,
  type AdminBrandAsset,
  type BrandAssetKind,
  type BrandBackground,
  type BrandPlacement,
} from '@storvify/shared';
import { useRef, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { Card } from '../components/card';
import { ArchiveIcon, PencilIcon, PlusIcon, RestoreIcon } from '../components/icons';
import { RowsSkeleton } from '../components/skeleton';
import { LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';

const tabClass =
  'inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

const tabs = [
  { to: '/marketing/library', title: 'library.tab.photos' },
  { to: '/marketing/library/logos', title: 'library.tab.logos' },
  { to: '/marketing/library/elements', title: 'library.tab.elements' },
] as const;

/** Fanerne i Bibliotek: Fotos, Logoer og Elementer. */
export function LibraryTabs() {
  const { t } = useI18n();
  return (
    <nav aria-label={t('library.tabs')} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex rounded-full bg-base-200 p-1">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className={tabClass}>
            {t(tab.title)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

// En ternet baggrund, så gennemsigtighed og lyse filer kan ses.
const checker =
  'bg-[length:24px_24px] bg-[linear-gradient(45deg,#0001_25%,transparent_25%,transparent_75%,#0001_75%),linear-gradient(45deg,#0001_25%,transparent_25%,transparent_75%,#0001_75%)] [background-position:0_0,12px_12px]';

/** Logoer eller elementer: upload med beskrivelse, baggrund og placering. */
export function BrandLibrary({ kind }: { kind: BrandAssetKind }) {
  const { t } = useI18n();
  const api = useApiClient();
  const list = useBrandAssets();
  const { create } = useChangeBrandAsset();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [description, setDescription] = useState('');
  const [background, setBackground] = useState<BrandBackground>('any');
  const [placement, setPlacement] = useState<BrandPlacement>('accent');
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Alle valgte filer får beskrivelsen, baggrunden og placeringen fra dialogen.
  async function upload(files: File[]) {
    if (input.current) input.current.value = '';
    setFailed(false);
    setUploading(true);
    for (const file of files.filter((f) => f.type === 'image/png' || f.type === 'image/svg+xml')) {
      try {
        const mimeType = file.type as 'image/png' | 'image/svg+xml';
        const target = await api.admin.social.uploadBrandAsset({ mimeType });
        const { error } = await supabase.storage
          .from(SOCIAL_MEDIA_BUCKET)
          .uploadToSignedUrl(target.path, target.token, file, { contentType: mimeType });
        if (error) throw error;
        await create.mutateAsync({
          path: target.path,
          kind,
          description: description.trim(),
          background,
          placement: kind === 'element' ? placement : null,
        });
      } catch {
        setFailed(true);
      }
    }
    setUploading(false);
  }

  const items = (list.data?.items ?? []).filter(
    (a) => a.kind === kind && (showArchived || a.status !== 'archived'),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title={t('nav.library')}
        lead={t(kind === 'logo' ? 'library.logosLead' : 'library.elementsLead')}
        action={
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={uploading}
              onClick={() => {
                setDescription('');
                setBackground('any');
                setPlacement('accent');
                dialog.current?.showModal();
              }}
            >
              <PlusIcon className="size-[18px]" />
              {t(uploading ? 'library.uploading' : 'library.upload')}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/png,image/svg+xml"
              multiple
              hidden
              onChange={(e) => upload([...(e.target.files ?? [])])}
            />
            <dialog ref={dialog} className="modal" aria-labelledby="brand-upload-title">
              <div className="modal-box max-w-sm space-y-4">
                <h2 id="brand-upload-title" className="text-lg font-bold">
                  {t('library.upload')}
                </h2>
                <p className="sv-muted text-sm">{t('library.fileHint')}</p>
                <AssetFields
                  kind={kind}
                  description={description}
                  background={background}
                  placement={placement}
                  onDescription={setDescription}
                  onBackground={setBackground}
                  onPlacement={setPlacement}
                />
                <div className="modal-action">
                  <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
                    {t('library.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!description.trim()}
                    onClick={() => {
                      dialog.current?.close();
                      input.current?.click();
                    }}
                  >
                    {t('library.chooseFiles')}
                  </button>
                </div>
              </div>
              <form method="dialog" className="modal-backdrop">
                <button type="submit">{t('library.cancel')}</button>
              </form>
            </dialog>
          </>
        }
      />
      <LibraryTabs />
      {failed && (
        <p role="alert" className="text-error">
          {t('library.uploadFailed')}
        </p>
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />
        {t('library.showArchived')}
      </label>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">
              {t(kind === 'logo' ? 'library.emptyLogos' : 'library.emptyElements')}
            </p>
          </Card>
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((asset) => (
              <AssetCard key={`${asset.id}-${asset.status}-${asset.description}`} asset={asset} />
            ))}
          </div>
        ))}
    </div>
  );
}

function AssetFields(props: {
  kind: BrandAssetKind;
  description: string;
  background: BrandBackground;
  placement: BrandPlacement;
  onDescription: (v: string) => void;
  onBackground: (v: BrandBackground) => void;
  onPlacement: (v: BrandPlacement) => void;
}): ReactNode {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <label className="block space-y-1">
        <span className="font-medium">{t('library.description')}</span>
        <input
          className="input w-full"
          maxLength={300}
          value={props.description}
          onChange={(e) => props.onDescription(e.target.value)}
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">{t('library.background')}</span>
        <select
          className="select w-full"
          value={props.background}
          onChange={(e) => props.onBackground(e.target.value as BrandBackground)}
        >
          {BrandBackgroundSchema.options.map((b) => (
            <option key={b} value={b}>
              {t(`library.background.${b}`)}
            </option>
          ))}
        </select>
      </label>
      {props.kind === 'element' && (
        <label className="block space-y-1">
          <span className="font-medium">{t('library.placement')}</span>
          <select
            className="select w-full"
            value={props.placement}
            onChange={(e) => props.onPlacement(e.target.value as BrandPlacement)}
          >
            {BrandPlacementSchema.options.map((p) => (
              <option key={p} value={p}>
                {t(`library.placement.${p}`)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

// Kortet viser filen på en ternet baggrund; Ret åbner felterne i kortet.
function AssetCard({ asset }: { asset: AdminBrandAsset }) {
  const { t } = useI18n();
  const { update } = useChangeBrandAsset();
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(asset.description);
  const [background, setBackground] = useState(asset.background);
  const [placement, setPlacement] = useState<BrandPlacement>(asset.placement ?? 'accent');
  const archived = asset.status === 'archived';
  const save = (status: 'ready' | 'archived') =>
    update.mutate({
      id: asset.id,
      input: {
        description: description.trim(),
        background,
        placement: asset.kind === 'element' ? placement : null,
        status,
      },
    });
  return (
    <Card className="space-y-3 overflow-hidden !p-0">
      <div className={`flex aspect-[4/3] items-center justify-center p-6 ${checker}`}>
        <img src={asset.url} alt={asset.description} className="max-h-full max-w-full object-contain" />
      </div>
      <div className="space-y-3 px-4 pb-4">
        {editing ? (
          <>
            <AssetFields
              kind={asset.kind}
              description={description}
              background={background}
              placement={placement}
              onDescription={setDescription}
              onBackground={setBackground}
              onPlacement={setPlacement}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!description.trim() || update.isPending}
                onClick={() => {
                  save(archived ? 'archived' : 'ready');
                  setEditing(false);
                }}
              >
                {t('library.save')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                {t('library.cancel')}
              </button>
            </div>
          </>
        ) : (
          <>
            <p>{asset.description}</p>
            <p className="sv-muted text-[14px]">
              {t(`library.background.${asset.background}`)}
              {asset.placement && ` · ${t(`library.placement.${asset.placement}`)}`}
              {archived && ` · ${t('library.archived')}`}
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                <PencilIcon className="size-4" />
                {t('library.edit')}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={update.isPending}
                onClick={() => save(archived ? 'ready' : 'archived')}
              >
                {archived ? <RestoreIcon className="size-4" /> : <ArchiveIcon className="size-4" />}
                {t(archived ? 'library.restore' : 'library.archive')}
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
```

Tjek mod koden før brug: at `PageHeader` tager `title`, `lead` og `action` (se `social-photos.tsx`), at `Card` tager `className`, at `PencilIcon`, `ArchiveIcon`, `RestoreIcon` og `PlusIcon` findes i `icons.tsx`, og at `t()` accepterer de dynamiske nøgler (`library.background.${b}`) som i `social-photos.tsx` (`photos.sources.${s}`). Kan Tailwind-klassen `checker` ikke bygges (arbitrary values), så brug en `style={{ backgroundImage, backgroundSize, backgroundPosition }}` med samme værdier.

- [ ] **Step 3: Fotos-fanen**

I `social-photos.tsx`: skift `title={t('nav.photos')}` til `title={t('nav.library')}`, importér `LibraryTabs` fra `./library`, og indsæt `<LibraryTabs />` lige efter `</PageHeader>`-elementet (før `{failed && …}`). Intet andet ændres.

- [ ] **Step 4: Router og sidebar**

`router.tsx`: importér `BrandLibrary` fra `./routes/library` og `Navigate` fra `react-router` (hvis det ikke allerede er importeret). Erstat linjen med `/marketing/photos`:

```tsx
              { path: '/marketing/library', element: <SocialPhotos />, handle: { title: 'nav.library' } },
              { path: '/marketing/library/logos', element: <BrandLibrary kind="logo" />, handle: { title: 'nav.library' } },
              { path: '/marketing/library/elements', element: <BrandLibrary kind="element" />, handle: { title: 'nav.library' } },
              // Den gamle sti, så bogmærker virker.
              { path: '/marketing/photos', element: <Navigate to="/marketing/library" replace /> },
```

`sidebar.tsx`: i `label`-unionen erstattes `'nav.photos'` med `'nav.library'`, og punktet bliver
`{ to: '/marketing/library', label: 'nav.library', icon: ImageIcon },`. Ret kommentaren over punkterne fra "resultater og fotos" til "resultater og biblioteket". Tjek at sidebaren markerer punktet aktivt på underfanerne (hvis `end` er sat på punkterne, så sæt det ikke for dette).

- [ ] **Step 5: Verificér**

Run: `pnpm --filter @storvify/admin exec tsc --noEmit -p . && pnpm --filter @storvify/admin lint && pnpm --filter @storvify/admin build`
Expected: ingen fejl.

Browser: admin kræver login, og Claude må ikke logge ind (memory `admin-ui-tjek-uden-login`). Rendér `BrandLibrary` med en falsk api-klient som beskrevet dér, eller rapportér, at siden ikke er set i browseren.

---

### Task 6: Grafikken, pladser til logo, accent og backdrop

**Files:**
- Modify: `apps/worker/src/social/video/compositions.tsx`

**Interfaces:**
- Consumes: `BrandProps` (Task 1).
- Produces: `SlideProps`, `ReelProps` og `ListenProps` udvides med `logo: string`, `accent: string`, `backdrop: string` (`BrandProps`). Tom streng: pladsen er tom (teksten "Storvify", den koralfarvede streg, ingen backdrop).

- [ ] **Step 1: Udvid props**

Importér `type BrandProps` fra `@storvify/shared`. Lad de tre interfaces udvide den: `export interface SlideProps extends BrandProps { … }` (og tilsvarende `ReelProps` og `ListenProps`; fjern `extends Record<string, unknown>`, for `BrandProps` har den). Opdatér `defaultProps` i `RemotionRoot` med `logo: '', accent: '', backdrop: ''` på alle tre.

- [ ] **Step 2: Logo og accent**

Erstat `Logo` og tilføj `Accent`:

```tsx
// Vores logo fra biblioteket, ellers "Storvify" som tekst. Fast højde, så
// logoet fylder det samme i hver grafik.
function Logo({ color, src }: { color: string; src: string }) {
  if (src) return <Img src={src} style={{ height: 56, width: 'auto', maxWidth: 360, objectFit: 'contain' }} />;
  return <div style={{ fontFamily: display, fontWeight: 800, fontSize: 44, color, letterSpacing: -0.5 }}>Storvify</div>;
}

// Et lille element fra biblioteket, hvor den koralfarvede streg står; ellers stregen.
function Accent({ src, width }: { src: string; width: number }) {
  if (src) return <Img src={src} style={{ maxHeight: 120, maxWidth: 200, objectFit: 'contain' }} />;
  return <div style={{ width, height: 10, borderRadius: 5, background: CORAL }} />;
}
```

I `Slide`: erstat `<div style={{ width: 96, height: 10, borderRadius: 5, background: CORAL }} />` med `<Accent src={accent} width={96} />` og `<Logo color={fg} />` med `<Logo color={fg} src={logo} />`. Tag `logo`, `accent`, `backdrop` med i destruktureringen.

I `Reel` og `Listen`: erstat `<div style={{ width: 72, height: 10, borderRadius: 5, background: CORAL }} />` med `<Accent src={accent} width={72} />` og `<Logo color={CREAM} />` med `<Logo color={CREAM} src={logo} />`. Tag `logo` og `accent` med i destruktureringen (`backdrop` bruges ikke i reel og lyd).

- [ ] **Step 3: Backdrop på billedet**

I `Slide`, lige efter `{photo && <Photo … />}`:

```tsx
      {/* Stort og svagt bag teksten, kun uden foto (fotoet er baggrunden). */}
      {backdrop && !photo && (
        <Img
          src={backdrop}
          style={{ position: 'absolute', right: -80, bottom: -80, width: 720, height: 720, objectFit: 'contain', opacity: 0.18 }}
        />
      )}
```

- [ ] **Step 4: Typecheck og lint**

Run: `pnpm --filter @storvify/worker exec tsc --noEmit -p . && pnpm --filter @storvify/worker lint`
Expected: fejl i `social-drafts.processor.ts` og `render.ts`, hvor props mangler `logo`/`accent`/`backdrop`, er forventet og rettes i Task 7. Står fejlen andre steder, så ret den her. Er der kun de forventede fejl, så gå videre; lint skal være grøn.

- [ ] **Step 5: Rendér lokalt (intet uploades)**

Lav to små testfiler i scratchpad (fx en hvid PNG-cirkel og en koral SVG-form; SVG kan skrives som tekst). Kør et script fra `apps/worker`, der bundler `src/social/video/index.ts` og kalder `renderStill` for `Slide` med:
1. `logo` og `accent` sat (data-URL eller `file://`-sti), `backdrop` sat, intet foto.
2. Alle tre tomme (skal se ud som i dag: tekst-logo og koralfarvet streg).

Se de to billeder (Read på JPEG'erne) og bekræft at logoet står nederst til venstre, accenten øverst, backdrop svagt nederst til højre, og at nr. 2 er uændret. Slet scriptet fra `apps/worker` bagefter.

---

### Task 7: Workeren: prompt, valg og render

**Files:**
- Create: `apps/worker/src/social/brand/library.ts`
- Modify: `packages/prompts/src/social-drafts.ts` (ny version `socialDraftsDaV11`)
- Modify: `packages/prompts/src/social-draft.ts` (ny version `socialDraftDaV4`)
- Modify: `packages/prompts/src/index.ts`
- Modify: `apps/worker/src/social-drafts/drafts.ts`
- Modify: `apps/worker/src/social-drafts/social-drafts.processor.ts`
- Modify: `apps/worker/src/social/video/render.ts` (kun `renderListen`)

**Interfaces:**
- Consumes: `brandAssets` (Task 2), `BrandAsset`, `BrandChoice`, `brandFor`, `SlideBackground` (Task 1), de udvidede props (Task 6).
- Produces: `brandLibrary(db): Promise<BrandAsset[]>`; `Draft` får `logoId`, `accentId`, `backdropId` (string).

- [ ] **Step 1: Hent filerne**

`apps/worker/src/social/brand/library.ts`:

```ts
import { brandAssets, type Db } from '@storvify/db';
import { SOCIAL_MEDIA_BUCKET, type BrandAsset } from '@storvify/shared';
import { eq } from 'drizzle-orm';
import { ENV } from 'varlock/env';

/** Logoer og elementer, grafikken må bruge: kun dem med status ready. */
export async function brandLibrary(db: Db): Promise<BrandAsset[]> {
  const rows = await db.select().from(brandAssets).where(eq(brandAssets.status, 'ready'));
  return rows.map((r) => ({
    id: r.id,
    url: `${ENV.SUPABASE_URL}/storage/v1/object/public/${SOCIAL_MEDIA_BUCKET}/${r.path}`,
    kind: r.kind,
    background: r.background,
    placement: r.placement,
    description: r.description,
  }));
}
```

- [ ] **Step 2: Felterne i Claudes svar**

I `drafts.ts`, i `DraftsSchema` efter `photoEdit: z.string(),`:

```ts
      // Logovariant og elementer fra biblioteket (id eller tom). Fælles for
      // begge udgaver; koden sikrer, at de passer til baggrunden (prompt v11).
      logoId: z.string(),
      accentId: z.string(),
      backdropId: z.string(),
```

- [ ] **Step 3: Prompterne**

`packages/prompts/src/social-drafts.ts`:
- Tilføj `brand: string;` i `SocialDraftsVars`.
- Omdøb `socialDraftsDaV10` til `socialDraftsDaV11`, sæt `version: 11`, og tilføj over den: `// v11: logoer og grafiske elementer fra biblioteket på faste pladser (logoId, accentId, backdropId).`
- I `system`, efter afsnittet, der begynder med `Foto: vælg et foto`, indsæt et nyt afsnit:

```
Logo og elementer: grafikken har faste pladser. Logoet står nederst, en accent øverst (lille), og en backdrop stort og svagt bag teksten (kun uden foto). Vælg en logovariant (logoId), der passer til opslagets stemning; koden bruger en anden variant, hvis din ikke kan ses på baggrunden. accentId og backdropId er et element fra listen med den placering, eller tom streng. Tom er fint. Brug ikke samme element i alle opslag, og samme element højst to gange om ugen. Kun id'er fra listen.
```

- I `render`, efter blokken `Fotos i biblioteket …`:

```
Logoer og elementer i biblioteket (vælg kun blandt disse):
${v.brand || '(ingen endnu)'}
```

`packages/prompts/src/social-draft.ts`:
- Tilføj `brand: string;` i `SocialDraftVars`.
- Importér `socialDraftsDaV11` i stedet for `socialDraftsDaV10`; omdøb til `socialDraftDaV4`, `version: 4`, `system: socialDraftsDaV11.system`, og tilføj kommentaren `// v4: systemteksten fra socialDraftsDaV11 (logoer og elementer).`
- Tilføj samme `Logoer og elementer i biblioteket …`-blok efter fotoblokken i `render`.

`packages/prompts/src/index.ts`: ret eksporterne til `socialDraftsDaV11` og `socialDraftDaV4`.

Run: `pnpm --filter @storvify/prompts exec tsc --noEmit -p . && pnpm --filter @storvify/prompts build`

- [ ] **Step 4: Processoren**

I `social-drafts.processor.ts`:

1. Ret importerne til `socialDraftsDaV11` og `socialDraftDaV4` og alle brug af dem. Importér `brandLibrary` fra `../social/brand/library` og `brandFor`, `type BrandAsset` fra `@storvify/shared`.
2. Tilføj en hjælper i klassen (ved `campaigns`):

```ts
  // Logoer og elementer som linjer i prompten.
  private brandLines(brand: BrandAsset[]): string {
    return brand
      .map((a) => `- id ${a.id} (${a.kind === 'logo' ? 'logo' : `element, ${a.placement}`}, baggrund: ${a.background}): ${a.description.replace(/\s+/g, ' ')}`)
      .join('\n');
  }
```

3. I ugens job og i `single()`: hent `const brand = await brandLibrary(this.db);` ved siden af `libraryPhotos`, og giv `brand: this.brandLines(brand)` med til `render({ … })`.
4. Giv `brand` videre: `versions(draft, profiles, photos, brand, label)` → `renderSafely(…, brand, …)` → `render(draft, profile, choice, src, brand, firstSlideOnly)`. Tilføj parameteren `brand: BrandAsset[]` i de tre signaturer, og opdatér alle kald (også `this.render(…)` til den uredigerede grafik i `versions`).
5. I `render`, hvor props bygges (baggrunden er mørk ved bordeaux eller foto, lys ved creme):

```ts
    const on = (background: 'light' | 'dark', withBackdrop: boolean) => brandFor(brand, draft, background, withBackdrop);
```

   - Lyd: `renderListen({ …, brand: on('dark', false) })`.
   - Reel: `renderReel({ headline, lines, photo, photoFocus, ...on('dark', false) }, photoId)`.
   - Carousel: hver slide er lys, når `i % 2 === 1` og der intet foto er på den:
     ```ts
     const light = i % 2 === 1;
     const slidePhoto = i === 0 ? photo : '';
     … renderSlide({ ...slide, counter: …, light, photo: slidePhoto, photoFocus, ...on(light && !slidePhoto ? 'light' : 'dark', !slidePhoto) }, …)
     ```
   - Billede: `renderSlide({ headline, body, counter: '', light: false, photo, photoFocus, ...on('dark', !photo) }, photoId)`.

   `draft` har `logoId`, `accentId` og `backdropId` og opfylder dermed `BrandChoice`.

6. I `render.ts`, `renderListen`: tilføj `brand: BrandProps` til input-typen og `...input.brand` i `props`.

- [ ] **Step 5: Verificér**

Run:
```
pnpm --filter @storvify/worker exec tsc --noEmit -p .
pnpm --filter @storvify/worker lint
pnpm --filter @storvify/worker build
pnpm --filter @storvify/shared exec vitest run
```
Expected: ingen fejl; shared-testene består.

Ingen AI-kald. Tjek med `git diff` på processoren, at ugens job stadig indsætter opslag som før, og at et ukendt id i `logoId`/`accentId`/`backdropId` kun giver tomme pladser (`brandFor`).

---

### Task 8: Docs

**Files:**
- Modify: `docs/MARKETING.md`
- Modify: `docs/BOOK_PIPELINE.md`
- Modify: `docs/RETENTION.md`

- [ ] **Step 1: MARKETING.md**

Find afsnittet om fotobiblioteket (søg på `Fotos` / `stock_photos`). Ret "Marketing → Fotos" til "Marketing → Bibliotek (fanen Fotos)", og tilføj et kort afsnit:

```markdown
### Logoer og elementer

Bibliotek har også fanerne **Logoer** og **Elementer** (`brand_assets`,
filerne i `social-media` under `brand/`). Den, der uploader, skriver
beskrivelsen og vælger baggrund (lys, mørk, begge) og for elementer
placering: **accent** (lille, hvor den koralfarvede streg står) eller
**backdrop** (stort og svagt bag teksten, kun uden foto). Claude vælger
logovariant og evt. elementer pr. opslag; koden bruger altid et logo, der kan
ses på baggrunden, og ignorerer et valg, der ikke passer. Uden logoer står
"Storvify" som tekst.
```

- [ ] **Step 2: BOOK_PIPELINE.md**

I afsnittet med `socialDraftsDaV9 og senere` (SoMe-fotos): ret `socialDraftsDaV10` til `socialDraftsDaV10 og senere`, og tilføj en sætning: "Fra `socialDraftsDaV11` vælger Claude også logovariant og elementer (`logoId`, `accentId`, `backdropId`); `brandFor` i `packages/shared` afgør, hvad der står på pladserne." Ret bulletten `socialDraftDaV3` til `socialDraftDaV4` og `socialDraftsDaV10` i den til `socialDraftsDaV11`.

- [ ] **Step 3: RETENTION.md**

Find rækken for `stock_photos` og tilføj en række/afsnit i samme stil for `brand_assets`: vores egne logoer og grafiske elementer, filer i `social-media` under `brand/`, ingen persondata ud over `created_by` (en af os, `set null`, når kontoen slettes). Opbevares, så længe vi bruger dem; arkiveres i stedet for at slettes.

- [ ] **Step 4: Tjek**

Run: `git diff --stat docs/` og læs ændringerne igennem.
