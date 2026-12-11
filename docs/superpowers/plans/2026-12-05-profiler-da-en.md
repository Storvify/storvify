# Dansk og engelsk profil: implementeringsplan

> **For agentiske workers:** PÅKRÆVET SUB-SKILL: Brug superpowers:subagent-driven-development (anbefalet) eller superpowers:executing-plans til at gennemføre planen opgave for opgave. Trinene bruger afkrydsning (`- [ ]`).

**Mål:** Opslag kan udgives på en dansk og en engelsk profil (Instagram og Facebook), hver for sig eller begge på én gang med egen tekst og eget medie.

**Arkitektur:** Hver udgave er en række i `posts` med `profile` (`da`/`en`) og et fælles `group_id`. Publisher, forsøg, tal, UTM, samtykke og kampagne virker uændret pr. række; workeren vælger side og konto ud fra profilen. Api'en holder de fælles felter (tidspunkt, status, platforme, bog, kampagne) ens i en gruppe, og editoren gemmer en hel gruppe på én gang.

**Teknik:** Drizzle + Postgres (Supabase), NestJS (api og worker, BullMQ), React + TanStack Query (admin), zod i `@storvify/shared`, vitest (api og shared), Meta Graph API, DeepL (kun api).

**Spec:** `docs/superpowers/specs/2026-12-05-profiler-da-en-design.md`

## Globale krav

- Claude committer og pusher aldrig (PROJECT.md). Hvor skill-skabelonen ville sige "Commit", står der "Stop: udvikleren committer".
- Bliv på `main`. Ingen worktrees.
- Kommentarer, docs og commit-beskeder på dansk. UI-tekst i `apps/admin/src/i18n/da.json` og `en.json`, aldrig hardcoded.
- Ingen værdier i env-filer. Nye nøgler: `=infisical()` i rodens `.env.schema`, i pick-listen for `apps/worker/.env.schema`, og i Infisical under både Development og Production. En nøgle i schemaet er påkrævet, så den tilføjes først, når værdien ligger i Infisical.
- Migrationer udvider kun; denne ændring trækker intet sammen.
- Tests: én pr. regel, test det observerbare (PROJECT.md "Tests"). Workeren har ingen test-opsætning, så regler, der skal testes, ligger som rene funktioner i `@storvify/shared`.
- DeepL må aldrig få brugerindhold. Oversæt-knappen er slået fra, når opslaget har en bog.
- Knapper har aldrig en kant (`docs/STYLEGUIDE.md`). Ikoner fra react-icons via `apps/admin/src/components/icons.tsx`.
- Ingen tankestreger (– eller —) i tekst til opslag eller i UI-tekst.
- Den lokale database er den samme som produktionens. Kør aldrig `pnpm migrate` uden udviklerens ja.

## Filer

| Fil | Ansvar |
|---|---|
| `packages/shared/src/social-posts.ts` | `PostProfileSchema`, `profileLink`, `draftProfiles`, `SavePostGroupSchema`, felter på `AdminPost`/`AdminCampaign` |
| `packages/shared/src/social-posts.test.ts` | Tests af `profileLink` og `draftProfiles` |
| `packages/db/src/schema/social.ts` | `posts.profile`, `posts.group_id`, `social_campaigns.profiles` |
| `packages/db/drizzle/0080_post_profiles.sql` | Migrationen (genereres) |
| `.env.schema`, `apps/worker/.env.schema` | `META_PAGE_ID_DA`, `META_IG_USER_ID_DA`, `WEB_URL_EN` til workeren |
| `apps/worker/src/social/meta.ts` | `metaAccount(profile)`; publish og insights pr. profil |
| `apps/worker/src/social/social.processor.ts` | Udgiver på profilens konto med `profileLink` |
| `apps/worker/src/social-metrics/social-metrics.processor.ts` | Facebook-tal med profilens side-token |
| `apps/api/src/social/social.service.ts` | `saveGroup`, gruppen følges ad i `update`/`reject`, `translate`, profil-filter i `results`, kampagners profiler |
| `apps/api/src/social/social.controller.ts` | `POST post-groups`, `POST translate` |
| `apps/api/src/social/social.module.ts` | Importerer `TranslationModule` |
| `apps/api/src/social/social.test.ts` | Tests af gruppen |
| `packages/api-client/src/{client,hooks}.tsx?` | `savePostGroup`, `translate`, `results` med profil |
| `apps/admin/src/components/post-groups.ts` | `groupPosts`, `siblingsOf` |
| `apps/admin/src/components/post-editor.tsx` | Profilvalg, fane pr. udgave, oversæt, "Brug samme som dansk" |
| `apps/admin/src/routes/social-calendar.tsx`, `social-week.tsx` | Ét kort pr. gruppe, mål pr. profil |
| `apps/admin/src/routes/social-results.tsx`, `social-campaigns.tsx` | Profil-filter, kampagnens profiler |
| `packages/prompts/src/social-drafts.ts` | Prompt v4 med engelske felter |
| `apps/worker/src/social-drafts/{drafts,social-drafts.processor}.ts` | Udkast pr. profil og gruppe |
| `docs/RETENTION.md`, `docs/DEPLOYMENT.md` | Profilen og de nye nøgler |

---

## Fase 1: data og publisher

Kan deployes alene. `META_PAGE_ID` og `META_IG_USER_ID` er de engelske
(internationale) konti; de danske er de nye `META_PAGE_ID_DA` og
`META_IG_USER_ID_DA`, som ligger i Infisical. Nye opslag er danske som
standard og udgives derfor på de danske konti fra fase 1.

### Task 1: Profil i shared og database

**Filer:**
- Ændr: `packages/shared/src/social-posts.ts`
- Ændr: `packages/db/src/schema/social.ts`
- Opret (genereres): `packages/db/drizzle/0080_post_profiles.sql`

**Interfaces:**
- Producerer: `PostProfileSchema`, `type PostProfile = 'da' | 'en'`, `posts.profile`, `posts.groupId`, `socialCampaigns.profiles`.

- [x] **Trin 1: Tilføj schemaet i shared**

I `packages/shared/src/social-posts.ts`, under `PostPlatformSchema`:

```ts
/** Profilen, et opslag udgives på: den danske eller den engelske side og konto. */
export const PostProfileSchema = z.enum(['da', 'en']);
export type PostProfile = z.infer<typeof PostProfileSchema>;
```

- [x] **Trin 2: Kolonnerne i databasen**

I `packages/db/src/schema/social.ts`: importér `PostProfileSchema` og `type PostProfile` fra `@storvify/shared`. I `posts`, efter `campaignId`:

```ts
    // Profilen, opslaget udgives på. Opslag fra før profilerne er udgivet på
    // de engelske (internationale) konti og sættes til 'en' i migrationen.
    profile: text().$type<PostProfile>().notNull().default('da'),
    // De to udgaver (da og en) af samme opslag deler et id. Null: kun én udgave.
    groupId: uuid(),
```

og i `posts`' liste med checks og indeks:

```ts
    check('posts_profile_check', oneOf('profile', PostProfileSchema.options)),
    index('posts_group_id_idx').on(t.groupId),
```

I `socialCampaigns`, efter `endsOn`:

```ts
    // Profilerne, kampagnen gælder for. Mors dag ligger fx ikke samme dag i UK.
    profiles: text()
      .array()
      .$type<PostProfile[]>()
      .notNull()
      .default(sql`'{da,en}'::text[]`),
```

og ændr dens checks til:

```ts
  (t) => [
    check('social_campaigns_dates_check', sql`${t.endsOn} >= ${t.startsOn}`),
    check(
      'social_campaigns_profiles_check',
      sql.raw(
        `cardinality(profiles) > 0 and profiles <@ array[${PostProfileSchema.options.map((v) => `'${v}'`).join(', ')}]::text[]`,
      ),
    ),
  ],
```

- [x] **Trin 3: Generér migrationen**

Kør: `cd packages/db && pnpm generate --name post_profiles`
Forventet: `drizzle/0080_post_profiles.sql` med `ADD COLUMN "profile" text DEFAULT 'da' NOT NULL`, `ADD COLUMN "group_id" uuid`, indekset, `ADD COLUMN "profiles" text[] DEFAULT '{da,en}'::text[] NOT NULL` og de to checks. Ingen `DROP`.

Datakorrektionen ligger i en separat, håndskrevet migration (packages/db/CLAUDE.md: ret aldrig i en genereret): `npx drizzle-kit generate --custom --name posts_profile_en` → `drizzle/0081_posts_profile_en.sql` med `UPDATE "posts" SET "profile" = 'en';` (opslagene fra før ligger på de engelske konti).

- [x] **Trin 4: Byg og typecheck**

Kør: `pnpm -F @storvify/shared -F @storvify/db build && pnpm -F @storvify/api -F @storvify/worker typecheck`
Forventet: ingen fejl.

- [ ] **Trin 5: Stop: udvikleren committer.** Migrationen køres ikke her.

### Task 2: Link pr. profil

**Filer:**
- Ændr: `packages/shared/src/social-posts.ts`
- Test: `packages/shared/src/social-posts.test.ts`

**Interfaces:**
- Forbruger: `postLink(linkUrl, platform, postId, campaign)` (findes).
- Producerer: `profileLink(urls: Record<PostProfile, string>, profile: PostProfile, platform: PostPlatform, postId: string, campaign: string | null): string`.

- [x] **Trin 1: Skriv den fejlende test**

Tilføj i `packages/shared/src/social-posts.test.ts`:

```ts
import { profileLink } from './social-posts';

describe('profileLink', () => {
  it('bruger profilens landing og sætter profilen i utm_term', () => {
    const urls = { da: 'https://storvify.dk', en: 'https://storvify.com' };
    const link = new URL(profileLink(urls, 'en', 'facebook', '00000000-0000-4000-8000-000000000001', 'Jul 2026'));
    expect(link.origin).toBe('https://storvify.com');
    expect(link.searchParams.get('utm_term')).toBe('en');
    expect(link.searchParams.get('utm_campaign')).toBe('jul-2026');
  });
});
```

- [x] **Trin 2: Kør testen, den skal fejle**

Kør: `cd packages/shared && npx vitest run src/social-posts.test.ts`
Forventet: FAIL, `profileLink` findes ikke.

- [x] **Trin 3: Implementér**

Under `postLink`:

```ts
/**
 * Linket i et opslag på en profil: profilens landing (dansk eller engelsk) med
 * UTM fra postLink og profilen som utm_term, så besøg kan deles pr. profil.
 */
export function profileLink(
  urls: Record<PostProfile, string>,
  profile: PostProfile,
  platform: PostPlatform,
  postId: string,
  campaign: string | null,
): string {
  const url = new URL(postLink(urls[profile], platform, postId, campaign));
  url.searchParams.set('utm_term', profile);
  return url.toString();
}
```

- [x] **Trin 4: Kør testen, den skal bestå**

Kør: `cd packages/shared && npx vitest run src/social-posts.test.ts`
Forventet: PASS (2 tests).

- [ ] **Trin 5: Stop: udvikleren committer.**

### Task 3: Publisher og tal på profilens konto

**Filer:**
- Ændr: `.env.schema` (efter `META_IG_USER_ID`), `apps/worker/.env.schema` (pick-listen)
- Ændr: `apps/worker/src/social/meta.ts`
- Ændr: `apps/worker/src/social/social.processor.ts`
- Ændr: `apps/worker/src/social-metrics/social-metrics.processor.ts`
- Ændr: `docs/DEPLOYMENT.md`, `docs/RETENTION.md`

**Interfaces:**
- Forbruger: `profileLink` (Task 2), `posts.profile` (Task 1).
- Producerer: `metaAccount(profile: PostProfile): { pageId: string; igUserId: string }`; `publishInstagram(media, profile)`, `publishFacebook(media, profile)`, `facebookInsights(postId, profile)` (`instagramInsights` uændret; mediets id er nok).

- [x] **Trin 1: Nøglerne** (værdierne ligger i Infisical; migration 0080 og 0081 er kørt 5. dec.) (værdierne ligger i Infisical; tjek at de findes under både Development og Production)

I rodens `.env.schema`, efter `META_IG_USER_ID=infisical()` og i samme stil som de kommentarer, der står der:

```
# Id'et på den danske Facebook-side. META_PAGE_ID er den engelske
# (internationale). System User'en skal have adgang til begge.
META_PAGE_ID_DA=infisical()

# Id'et på den danske Instagram-konto (professionel konto koblet til den
# danske side). META_IG_USER_ID er den engelske.
META_IG_USER_ID_DA=infisical()
```

I `apps/worker/.env.schema`: tilføj `META_PAGE_ID_DA, META_IG_USER_ID_DA, WEB_URL_EN` i `pick=[...]`. Ret også kommentarerne ved `META_PAGE_ID` og `META_IG_USER_ID` i rodens `.env.schema` til "den engelske (internationale)".

Kør: `pnpm -F @storvify/worker typecheck` (kører `varlock codegen`). Forventet: ingen fejl.

- [x] **Trin 2: `metaAccount` og profil i Meta-kaldene**

I `apps/worker/src/social/meta.ts`:

```ts
/** Siden og Instagram-kontoen for en profil. */
export function metaAccount(profile: PostProfile): { pageId: string; igUserId: string } {
  // META_PAGE_ID og META_IG_USER_ID er de engelske (internationale) konti.
  return profile === 'da'
    ? { pageId: ENV.META_PAGE_ID_DA, igUserId: ENV.META_IG_USER_ID_DA }
    : { pageId: ENV.META_PAGE_ID, igUserId: ENV.META_IG_USER_ID };
}
```

- `publishInstagram(media: MetaMedia, profile: PostProfile)`: `const igUser = metaAccount(profile).igUserId;`
- `pageAccessToken(pageId: string)`: brug `pageId` i stedet for `ENV.META_PAGE_ID`.
- `publishFacebook(media: MetaMedia, profile: PostProfile)`: `const { pageId } = metaAccount(profile); const pageToken = await pageAccessToken(pageId);`
- `facebookInsights(postId: string, profile: PostProfile)`: `const token = await pageAccessToken(metaAccount(profile).pageId);`

Importér `type PostProfile` fra `@storvify/shared`.

- [x] **Trin 3: Publisheren**

I `apps/worker/src/social/social.processor.ts`, i `publish(post)`:

```ts
      if (post.platforms.includes('instagram') && !post.igMediaId) {
        const igMediaId = await publishInstagram(media, post.profile);
        ...
      }
      if (post.platforms.includes('facebook') && !post.fbPostId) {
        const caption = post.linkUrl
          ? `${post.caption}\n\n${profileLink(LANDING, post.profile, 'facebook', post.id, await this.campaignTitle(post.campaignId))}`
          : post.caption;
        const fbPostId = await publishFacebook({ ...media, caption }, post.profile);
        ...
      }
```

med øverst i filen:

```ts
// Landingen pr. profil. linkUrl på opslaget siger kun, at der skal være et link.
const LANDING = { da: ENV.WEB_URL_DA, en: ENV.WEB_URL_EN };
```

(importér `ENV` fra `varlock/env` og `profileLink` i stedet for `postLink`). `linkUrl` bliver et flag: er den sat, får opslaget profilens landing. Ret kommentaren på `posts.linkUrl` i `packages/db/src/schema/social.ts` til: `// Er den sat, får Facebook-opslaget et link til profilens landing med UTM (profileLink).`

- [x] **Trin 4: Tallene**

I `apps/worker/src/social-metrics/social-metrics.processor.ts`, i `fetchMetrics`: vælg også `profile: posts.profile`, og byg kilderne sådan:

```ts
      const sources: [PostPlatform, string | null, (id: string) => Promise<MetaInsights>][] = [
        ['instagram', post.igMediaId, instagramInsights],
        ['facebook', post.fbPostId, (id) => facebookInsights(id, post.profile)],
      ];
```

- [x] **Trin 5: Docs**

- `docs/DEPLOYMENT.md`: under Meta-nøglerne, `META_PAGE_ID_DA` og `META_IG_USER_ID_DA` (kun worker), at `META_PAGE_ID` og `META_IG_USER_ID` er de engelske (internationale), og at System User'en skal have adgang til begge sæt konti i Business Manager.
- `docs/RETENTION.md`: i rækken "Vores opslag om en bog" og under "Meta (Facebook og Instagram)": "på den danske eller den engelske profil".

- [x] **Trin 6: Typecheck, lint og tests**

Kør: `pnpm -F @storvify/worker typecheck && pnpm -F @storvify/worker lint && cd packages/shared && npx vitest run`
Forventet: ingen fejl, alle tests består.

- [ ] **Trin 7: Stop: udvikleren committer.** Fase 1 kan deployes nu (migration 0080 køres af api'en ved start).

---

## Fase 2: api og editor

### Task 4: Gruppen i api'en

**Filer:**
- Ændr: `packages/shared/src/social-posts.ts`
- Ændr: `apps/api/src/social/social.service.ts`, `social.controller.ts`, `social.module.ts`
- Test: `apps/api/src/social/social.test.ts`

**Interfaces:**
- Forbruger: `PostProfileSchema` (Task 1).
- Producerer:
  - `AdminPost` får `profile: PostProfile` og `groupId: string | null`.
  - `SavePostGroupSchema` / `type SavePostGroup` (nedenfor).
  - `SocialService.saveGroup(input: SavePostGroup): Promise<AdminPostList>`; `POST /admin/social/post-groups` → `AdminPostList`.
  - `SocialService.translate(text: string): Promise<{ text: string }>`; `POST /admin/social/translate` `{ text }` → `{ text }`.
  - `SocialService.update(id, input)` og `reject(id)` får den anden udgave i gruppen med.

- [x] **Trin 1: Schemas i shared**

I `AdminPostSchema` efter `campaignTitle`:

```ts
  profile: PostProfileSchema,
  groupId: z.uuid().nullable(),
```

Efter `SavePostSchema`:

```ts
/** Én udgave af et opslag: tekst og medie til én profil. id: en eksisterende række. */
export const PostVariantSchema = z.object({
  id: z.uuid().nullable(),
  profile: PostProfileSchema,
  caption: z.string().trim().min(1).max(POST_CAPTION_MAX),
  mediaUrl: z.url(),
  mediaType: PostMediaTypeSchema,
  carouselUrls: z.array(z.url()).min(2).max(10).nullable().default(null),
});
export type PostVariant = z.infer<typeof PostVariantSchema>;

/**
 * Et opslag med én eller to udgaver, gemt på én gang. Tidspunkt, status,
 * platforme, bog og kampagne er fælles. removeIds: udgaver, der er fravalgt.
 */
export const SavePostGroupSchema = z.object({
  scheduledAt: z.iso.datetime(),
  platforms: z.array(PostPlatformSchema).min(1),
  bookId: z.uuid().nullable(),
  campaignId: z.uuid().nullable(),
  status: z.enum(['draft', 'approved']),
  variants: z
    .array(PostVariantSchema)
    .min(1)
    .max(2)
    .refine((v) => new Set(v.map((x) => x.profile)).size === v.length, 'Én udgave pr. profil'),
  removeIds: z.array(z.uuid()).default([]),
});
export type SavePostGroup = z.infer<typeof SavePostGroupSchema>;

export const TranslatePostSchema = z.object({ text: z.string().trim().min(1).max(POST_CAPTION_MAX) });
export type TranslatePost = z.infer<typeof TranslatePostSchema>;
```

Byg: `pnpm -F @storvify/shared build`.

- [x] **Trin 2: Skriv de fejlende tests**

I `apps/api/src/social/social.test.ts`. `SocialService` får en fjerde parameter (Trin 4); ret `beforeEach` til `new SocialService(db, {} as SocialStorage, {} as Queue, translation)` med

```ts
const translation = { translate: vi.fn(async (texts: string[]) => texts.map((t) => `EN: ${t}`)) } as unknown as TranslationService;
```

(importér `TranslationService` fra `../translation/translation.service`). Tilføj:

```ts
const variant = (profile: 'da' | 'en', id: string | null = null) => ({
  id,
  profile,
  caption: `Tekst ${profile}`,
  mediaUrl: `https://example.com/${profile}.jpg`,
  mediaType: 'image' as const,
  carouselUrls: null,
});
const group = {
  scheduledAt: '2026-12-07T06:30:00.000Z',
  platforms: ['instagram' as const],
  bookId: null,
  campaignId: null,
  status: 'draft' as const,
  removeIds: [],
};

describe('opslag med to udgaver', () => {
  it('flyttes og godkendes sammen, når den ene udgave rettes', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    expect(items.map((p) => p.profile).sort()).toEqual(['da', 'en']);
    expect(items[0]!.groupId).toBe(items[1]!.groupId);
    const da = items.find((p) => p.profile === 'da')!;

    await social.update(da.id, { ...post, bookId: null, status: 'approved', scheduledAt: '2026-12-08T19:30:00.000Z' });

    const both = await social.list({ from: '2026-12-01T00:00:00.000Z', to: '2026-12-31T00:00:00.000Z' });
    expect(both.items.map((p) => [p.profile, p.status, p.scheduledAt])).toEqual([
      ['da', 'approved', '2026-12-08T19:30:00.000Z'],
      ['en', 'approved', '2026-12-08T19:30:00.000Z'],
    ]);
  });

  it('sletter en fravalgt udgave, men ikke en udgivet', async () => {
    const { items } = await social.saveGroup({ ...group, variants: [variant('da'), variant('en')] });
    const da = items.find((p) => p.profile === 'da')!;
    const en = items.find((p) => p.profile === 'en')!;

    await db.update(schema.posts).set({ status: 'published' }).where(eq(schema.posts.id, en.id));
    await expect(
      social.saveGroup({ ...group, variants: [variant('da', da.id)], removeIds: [en.id] }),
    ).rejects.toBeInstanceOf(ConflictException);

    await db.update(schema.posts).set({ status: 'draft' }).where(eq(schema.posts.id, en.id));
    const kept = await social.saveGroup({ ...group, variants: [variant('da', da.id)], removeIds: [en.id] });
    expect(kept.items.map((p) => [p.profile, p.groupId])).toEqual([['da', null]]);
  });
});
```

Bemærk: `list` sorterer på `scheduledAt`; to rækker med samme tid kommer i vilkårlig rækkefølge. Sortér i testen: `both.items.sort((a, b) => a.profile.localeCompare(b.profile))` før `map`.

- [x] **Trin 3: Kør testene, de skal fejle**

Kør: `cd apps/api && npx vitest run src/social/social.test.ts`
Forventet: FAIL, `saveGroup` findes ikke.

- [x] **Trin 4: Implementér i service og controller**

`apps/api/src/social/social.module.ts`: `imports: [TranslationModule, BullModule.registerQueue({ name: QUEUES.socialDrafts })]` (importér `TranslationModule` fra `../translation/translation.module`).

`social.service.ts`:

- Konstruktør: tilføj `private readonly translation: TranslationService` til sidst.
- `postColumns`: tilføj `profile: posts.profile, groupId: posts.groupId`.
- Fælles felter, der følger gruppen:

```ts
/** Felterne, de to udgaver af et opslag altid har ens. */
function shared(input: Pick<SavePost, 'status' | 'scheduledAt' | 'platforms' | 'bookId'> & { campaignId?: string | null }) {
  return {
    status: input.status,
    scheduledAt: new Date(input.scheduledAt),
    platforms: input.platforms,
    bookId: input.bookId,
    campaignId: input.campaignId,
  };
}
```

- I `update`, efter rækken er opdateret og før `return this.get(id)`:

```ts
    // Den anden udgave følger med: samme tidspunkt, status, platforme, bog og kampagne.
    await this.syncGroup(id);
```

med

```ts
  private async syncGroup(id: string): Promise<void> {
    const [row] = await this.db
      .select({ groupId: posts.groupId, status: posts.status, scheduledAt: posts.scheduledAt, platforms: posts.platforms, bookId: posts.bookId, campaignId: posts.campaignId })
      .from(posts)
      .where(eq(posts.id, id));
    if (!row?.groupId) return;
    const { groupId, ...fields } = row;
    await this.db
      .update(posts)
      .set({ ...fields, attempts: 0, lastError: null })
      .where(and(eq(posts.groupId, groupId), ne(posts.id, id), inArray(posts.status, [...EDITABLE])));
  }
```

- I `reject`: efter rækken er afvist, `await this.db.update(posts).set({ status: 'rejected' }).where(and(eq(posts.groupId, groupId), eq(posts.status, 'draft')))`, hvor `groupId` læses fra `.returning({ id: posts.id, groupId: posts.groupId })` (spring over, hvis null).
- `saveGroup`:

```ts
  async saveGroup(input: SavePostGroup): Promise<AdminPostList> {
    // Samme regel som checkConsent: bogen skal have et aktivt samtykke.
    if (input.bookId && !(await this.hasConsent(input.bookId))) {
      throw new ConflictException('Bogen har intet aktivt samtykke');
    }
    return this.db.transaction(async (tx) => {
      if (input.removeIds.length > 0) {
        const removed = await tx
          .delete(posts)
          .where(and(inArray(posts.id, input.removeIds), inArray(posts.status, [...EDITABLE, 'rejected'])))
          .returning({ id: posts.id });
        // En udgivet udgave ligger hos Meta og kan ikke fravælges.
        if (removed.length !== input.removeIds.length) throw new ConflictException('En udgivet udgave kan ikke fravælges');
      }
      const existing = input.variants.find((v) => v.id)?.id;
      const [current] = existing
        ? await tx.select({ groupId: posts.groupId }).from(posts).where(eq(posts.id, existing))
        : [];
      const groupId = input.variants.length > 1 ? (current?.groupId ?? randomUUID()) : null;
      const ids: string[] = [];
      for (const variant of input.variants) {
        const values = {
          ...shared(input),
          profile: variant.profile,
          groupId,
          caption: variant.caption,
          mediaUrl: variant.mediaUrl,
          mediaType: variant.mediaType,
          carouselUrls: variant.mediaType === 'carousel' ? variant.carouselUrls : null,
        };
        if (variant.mediaType === 'carousel' && !variant.carouselUrls) throw new BadRequestException('A carousel needs slides');
        if (variant.id) {
          const [row] = await tx
            .update(posts)
            .set({ ...values, attempts: 0, lastError: null })
            .where(and(eq(posts.id, variant.id), inArray(posts.status, [...EDITABLE])))
            .returning({ id: posts.id });
          if (!row) throw new NotFoundException();
          ids.push(row.id);
        } else {
          // Et nyt opslag fra editoren har intet link, som i dag. linkUrl på en
          // eksisterende udgave (fx et AI-udkast) røres ikke.
          const [row] = await tx.insert(posts).values(values).returning({ id: posts.id });
          ids.push(row!.id);
        }
      }
      return ids;
    }).then(async (ids) => ({ items: await Promise.all(ids.map((id) => this.get(id))) }));
  }

  async translate(text: string): Promise<{ text: string }> {
    const [translated] = await this.translation.translate([text], 'da', 'en');
    if (!translated) throw new BadGatewayException('Oversættelsen fejlede');
    return { text: translated };
  }
```

Importér `ne` og `BadGatewayException`, `type SavePostGroup`, `type PostVariant` efter behov.

`social.controller.ts`:

```ts
  @Post('post-groups')
  saveGroup(@Body(new ZodValidationPipe(SavePostGroupSchema)) input: SavePostGroup): Promise<AdminPostList> {
    return this.social.saveGroup(input);
  }

  @Post('translate')
  translate(@Body(new ZodValidationPipe(TranslatePostSchema)) { text }: TranslatePost): Promise<{ text: string }> {
    return this.social.translate(text);
  }
```

- [x] **Trin 5: Kør testene, de skal bestå**

Kør: `cd apps/api && npx vitest run src/social/social.test.ts`
Forventet: PASS (alle, også de gamle).

- [x] **Trin 6: Typecheck og lint**

Kør: `pnpm -F @storvify/api typecheck && pnpm -F @storvify/api lint`
Forventet: ingen fejl.

- [ ] **Trin 7: Stop: udvikleren committer.**

### Task 5: api-client

**Filer:**
- Ændr: `packages/api-client/src/client.ts`, `hooks.tsx`

**Interfaces:**
- Forbruger: `SavePostGroupSchema`, `TranslatePostSchema`, `AdminPostListSchema` (Task 4).
- Producerer: `api.admin.social.savePostGroup(input)`, `api.admin.social.translate(text)`, `useSavePostGroup()`, `useTranslatePost()`.

- [x] **Trin 1: Klienten**

I `admin.social`:

```ts
        savePostGroup: (input: SavePostGroup): Promise<AdminPostList> =>
          request(AdminPostListSchema, '/admin/social/post-groups', { method: 'POST', body: JSON.stringify(input) }),
        translate: (text: string): Promise<{ text: string }> =>
          request(z.object({ text: z.string() }), '/admin/social/translate', { method: 'POST', body: JSON.stringify({ text }) }),
```

- [x] **Trin 2: Hooks**

```ts
/** Gem et opslag med én eller to udgaver på én gang. */
export function useSavePostGroup() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SavePostGroup) => api.admin.social.savePostGroup(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.social }),
  });
}

/** Den danske tekst på engelsk (DeepL). Kun uden bog. */
export function useTranslatePost() {
  const api = useApiClient();
  return useMutation({ mutationFn: (text: string) => api.admin.social.translate(text) });
}
```

- [x] **Trin 3: Byg og typecheck**

Kør: `pnpm -F @storvify/api-client build && pnpm -F @storvify/api-client typecheck`
Forventet: ingen fejl.

- [ ] **Trin 4: Stop: udvikleren committer.**

### Task 6: Grupper i kalender og uge

**Filer:**
- Opret: `apps/admin/src/components/post-groups.ts`
- Ændr: `apps/admin/src/routes/social-calendar.tsx`, `social-week.tsx`
- Ændr: `apps/admin/src/i18n/da.json`, `en.json`

**Interfaces:**
- Forbruger: `AdminPost.profile`, `AdminPost.groupId` (Task 4).
- Producerer: `groupPosts(items: AdminPost[]): AdminPost[]` (én række pr. gruppe, den danske først) og `siblingsOf(items: AdminPost[], post: AdminPost): AdminPost[]` (alle udgaver i postens gruppe, dansk først). Editoren (Task 7) tager `posts: AdminPost[]`.

- [x] **Trin 1: Hjælperne**

`apps/admin/src/components/post-groups.ts`:

```ts
import type { AdminPost } from '@storvify/shared';

// 'da' < 'en', så den danske udgave kommer først.
const byProfile = (a: AdminPost, b: AdminPost) => a.profile.localeCompare(b.profile);

/** Alle udgaver i postens gruppe, dansk først. Uden gruppe kun posten selv. */
export function siblingsOf(items: AdminPost[], post: AdminPost): AdminPost[] {
  if (!post.groupId) return [post];
  return items.filter((item) => item.groupId === post.groupId).sort(byProfile);
}

/**
 * Én række pr. opslag: den første udgave (dansk, hvis den findes) står for
 * gruppen i kalenderen og ugen. Rækkefølgen bevares.
 */
export function groupPosts(items: AdminPost[]): AdminPost[] {
  return items.filter((post) => siblingsOf(items, post)[0]!.id === post.id);
}
```

- [x] **Trin 2: Kalenderen**

I `social-calendar.tsx`:
- `items` (useMemo): `groupPosts(...)` om den sorterede liste.
- `editing` får `posts: AdminPost[]` i stedet for `post: AdminPost | null`; `onOpen: (post) => setEditing({ posts: siblingsOf(list.data?.items ?? [], post), day: ... })`; nyt opslag: `posts: []`.
- `PlatformIcons` får profilerne med: vis små mærker `DA`/`EN` (`badgeClass`) for `siblingsOf(all, post).map((p) => p.profile)`. Send `all = list.data?.items ?? []` ned via `Shared`.
- `move` uændret: api'en flytter den anden udgave med (Task 4).

- [x] **Trin 3: Ugen**

I `social-week.tsx`:
- `drafts` og `failed` bygges af `groupPosts(items)`.
- Målet pr. profil:

```ts
const doneFor = (profile: PostProfile) => inWeek.filter((post) => post.profile === profile && counts(post)).length;
```

  og i kortet: `t('social.goalProfiles', { da: doneFor('da'), en: doneFor('en'), target: WEEKLY_POST_TARGET })`. Fremskridtslinjen følger den danske (`doneFor('da')`), som før.
- Ledige tidsrum tæller grupper (en gruppe optager ét tidsrum): brug `groupPosts(inWeek)` i `free`.
- `editing` som i kalenderen.

- [x] **Trin 4: Tekster**

`da.json`: `"social.goalProfiles": "DA {da} af {target} · EN {en} af {target}"`, `"social.profile.da": "DA"`, `"social.profile.en": "EN"`.
`en.json`: `"social.goalProfiles": "DA {da} of {target} · EN {en} of {target}"`, `"social.profile.da": "DA"`, `"social.profile.en": "EN"`.

- [x] **Trin 5: Typecheck og lint**

Kør: `pnpm -F @storvify/admin typecheck && pnpm -F @storvify/admin lint`
Forventet: fejl kun i `post-editor.tsx` (prop `posts`), som Task 7 løser. Kør Task 7 med det samme bagefter.

### Task 7: Editoren med udgaver

**Filer:**
- Ændr: `apps/admin/src/components/post-editor.tsx`
- Ændr: `apps/admin/src/i18n/da.json`, `en.json`

**Interfaces:**
- Forbruger: `useSavePostGroup`, `useTranslatePost` (Task 5), `siblingsOf` (Task 6).
- Producerer: `PostEditor({ posts: AdminPost[]; day: string; onClose })`.

- [x] **Trin 1: Tilstand pr. udgave**

Erstat `caption`/`slides`/`active` med tilstand pr. profil:

```ts
type Draft = { id: string | null; caption: string; slides: Slide[]; status: AdminPost['status'] | null };

const empty: Draft = { id: null, caption: '', slides: [], status: null };
const fromPost = (post: AdminPost): Draft => ({ id: post.id, caption: post.caption, slides: initialSlides(post), status: post.status });

const lead = posts[0] ?? null; // fælles felter (tid, platforme, bog, kampagne) læses herfra
const [drafts, setDrafts] = useState<Record<PostProfile, Draft>>(() => ({
  da: posts.find((p) => p.profile === 'da') ? fromPost(posts.find((p) => p.profile === 'da')!) : empty,
  en: posts.find((p) => p.profile === 'en') ? fromPost(posts.find((p) => p.profile === 'en')!) : empty,
}));
const [profiles, setProfiles] = useState<PostProfile[]>(() => (posts.length ? posts.map((p) => p.profile) : ['da']));
const [tab, setTab] = useState<PostProfile>(profiles[0]!);
const [active, setActive] = useState(0);
const draft = drafts[tab];
const setDraft = (next: Partial<Draft>) => setDrafts((all) => ({ ...all, [tab]: { ...all[tab], ...next } }));
const readOnly = draft.status === 'published';
```

`upload`, `move` og `remove` læser `draft.slides` og skriver med `setDraft({ slides })`.

- [x] **Trin 2: Profilvalg og faner**

Øverst i formularen (før medierne), to vælgerknapper i samme stil som platformene:

```tsx
<div role="group" aria-label={t('social.profiles')} className="flex flex-wrap gap-2">
  {PostProfileSchema.options.map((profile) => {
    const on = profiles.includes(profile);
    const locked = drafts[profile].status === 'published';
    return (
      <button
        key={profile}
        type="button"
        aria-pressed={on}
        disabled={locked || (on && profiles.length === 1)}
        onClick={() => {
          const next = on ? profiles.filter((p) => p !== profile) : [...profiles, profile];
          setProfiles(next);
          if (!next.includes(tab)) setTab(next[0]!);
          if (!on) setTab(profile);
        }}
        className={chipClass}
      >
        {t(`social.profileName.${profile}`)}
      </button>
    );
  })}
</div>
```

Når to profiler er valgt, vises faner (`role="tablist"`) over tekst og medie. En fane får en advarsel (`WarningIcon`), hvis dens udgave mangler tekst eller medie.

- [x] **Trin 3: Oversæt og "Brug samme som dansk"**

På fanen `en`:

```tsx
const translate = useTranslatePost();
...
{tab === 'en' && (
  <div className="flex flex-wrap gap-2">
    <button
      type="button"
      className={softButton}
      // Teksten kan citere bogen, og DeepL må gemme det, der sendes.
      disabled={!!bookId || !drafts.da.caption.trim() || translate.isPending}
      title={bookId ? t('social.translateNoBook') : undefined}
      onClick={() => {
        if (drafts.en.caption.trim() && !window.confirm(t('social.translateReplace'))) return;
        translate.mutate(drafts.da.caption, { onSuccess: ({ text }) => setDrafts((all) => ({ ...all, en: { ...all.en, caption: text } })) });
      }}
    >
      {t('social.translate')}
    </button>
    <button
      type="button"
      className={softButton}
      disabled={drafts.da.slides.length === 0}
      onClick={() => setDrafts((all) => ({ ...all, en: { ...all.en, slides: all.da.slides } }))}
    >
      {t('social.sameMedia')}
    </button>
  </div>
)}
{translate.isError && <p className="text-[14px] text-error">{t('support.error')}</p>}
```

- [x] **Trin 4: Gem gruppen**

```ts
const save = useSavePostGroup();
const ready = profiles.every((p) => drafts[p].caption.trim() && drafts[p].slides.length > 0);

function submit(status: 'draft' | 'approved') {
  if (!ready) return;
  save.mutate(
    {
      status,
      scheduledAt: new Date(`${on}T${time}:00`).toISOString(),
      platforms,
      bookId: bookId || null,
      campaignId: campaignId || null,
      variants: profiles.map((profile) => {
        const { id, caption, slides } = drafts[profile];
        const carousel = slides.length > 1;
        return {
          id,
          profile,
          caption: caption.trim(),
          mediaUrl: slides[0]!.url,
          mediaType: carousel ? 'carousel' : slides[0]!.type,
          carouselUrls: carousel ? slides.map((s) => s.url) : null,
        };
      }),
      // Fravalgte udgaver, der findes, slettes.
      removeIds: PostProfileSchema.options
        .filter((p) => !profiles.includes(p) && drafts[p].id)
        .map((p) => drafts[p].id!),
    },
    { onSuccess: onClose },
  );
}
```

Knapperne "Gem kladde" og "Godkend" er slået fra, når `!ready`. Forhåndsvisningen bruger `draft.caption` og `draft.slides`.

- [x] **Trin 5: Tekster**

`da.json`:

```json
"social.profiles": "Profiler",
"social.profileName.da": "Dansk",
"social.profileName.en": "Engelsk",
"social.translate": "Oversæt til engelsk",
"social.translateNoBook": "Kan ikke oversættes, når opslaget har en bog. Skriv den engelske tekst selv.",
"social.translateReplace": "Erstat den engelske tekst med en oversættelse?",
"social.sameMedia": "Brug samme som dansk",
"social.variantMissing": "Mangler tekst eller billede"
```

`en.json`:

```json
"social.profiles": "Profiles",
"social.profileName.da": "Danish",
"social.profileName.en": "English",
"social.translate": "Translate to English",
"social.translateNoBook": "Cannot be translated when the post has a book. Write the English text yourself.",
"social.translateReplace": "Replace the English text with a translation?",
"social.sameMedia": "Use the same as Danish",
"social.variantMissing": "Missing text or image"
```

- [x] **Trin 6: Typecheck, lint og build**

Kør: `pnpm -F @storvify/admin typecheck && pnpm -F @storvify/admin lint && pnpm -F @storvify/admin build`
Forventet: ingen fejl.

- [x] **Trin 7: Tjek i admin** (5. dec.: profilvalg, faner, advarsel, oversæt-knap og EN-mærke tjekket uden at gemme, fordi databasen er fælles; gem, flyt og fravalg er dækket af api-testene) (kræver migration 0080 i databasen; spørg udvikleren, før den køres)

I browser-panelet på `http://localhost:5174/social`:
1. "Nyt opslag" → vælg Dansk og Engelsk → upload et billede på Dansk, skriv tekst → fanen Engelsk viser advarsel og "Godkend" er slået fra.
2. "Oversæt til engelsk" udfylder den engelske tekst; "Brug samme som dansk" giver samme billede → "Gem kladde".
3. Kalenderen viser ét kort med DA og EN. Træk det til et andet tidsrum → åbn igen, begge udgaver har det nye tidspunkt.
4. Vælg en bog → "Oversæt til engelsk" er slået fra.
5. Fravælg Engelsk og gem → kun den danske udgave er tilbage.
6. Slet testopslaget bagefter (afvis kladden), så det ikke udgives.

- [ ] **Trin 8: Stop: udvikleren committer.**

---

## Fase 3: AI-udkast

### Task 8: Kampagnens profiler og udkast pr. profil

**Filer:**
- Ændr: `packages/shared/src/social-posts.ts` (+ test)
- Ændr: `apps/api/src/social/social.service.ts` (kampagnens `profiles`)
- Ændr: `apps/admin/src/routes/social-campaigns.tsx`, i18n
- Ændr: `packages/prompts/src/social-drafts.ts`, `packages/prompts/src/index.ts`
- Ændr: `apps/worker/src/social-drafts/drafts.ts`, `social-drafts.processor.ts`

**Interfaces:**
- Forbruger: `socialCampaigns.profiles` (Task 1), `posts.profile/groupId` (Task 1).
- Producerer: `draftProfiles(campaignProfiles: PostProfile[] | null): PostProfile[]`; `CreateCampaignSchema.profiles`; `AdminCampaign.profiles`; `socialDraftsDaV4`.

- [x] **Trin 1: Skriv den fejlende test**

I `packages/shared/src/social-posts.test.ts`:

```ts
import { draftProfiles } from './social-posts';

describe('draftProfiles', () => {
  it('laver et udkast til en kampagne kun på kampagnens profiler, ellers på begge', () => {
    expect(draftProfiles(['da'])).toEqual(['da']);
    expect(draftProfiles(null)).toEqual(['da', 'en']);
  });
});
```

Kør: `cd packages/shared && npx vitest run src/social-posts.test.ts` → FAIL.

- [x] **Trin 2: Implementér**

```ts
/** Profilerne, et AI-udkast laves på: kampagnens, hvis det hører til en, ellers begge. */
export function draftProfiles(campaignProfiles: PostProfile[] | null): PostProfile[] {
  return campaignProfiles ?? [...PostProfileSchema.options];
}
```

Kør testen igen → PASS.

- [x] **Trin 3: Kampagnens profiler i schema, api og admin**

- `CreateCampaignSchema`: `profiles: z.array(PostProfileSchema).min(1).default(['da', 'en'])`. `AdminCampaignSchema`: `profiles: z.array(PostProfileSchema)`.
- `social.service.ts`: `campaignColumns` får `profiles: socialCampaigns.profiles`. `create`/`update` gemmer det via `...input` (findes).
- `social-campaigns.tsx`: to vælgerknapper (Dansk, Engelsk, `chipClass`, mindst én) i formularen; `startEdit` sætter dem; listen viser `campaign.profiles.map((p) => t(`social.profileName.${p}`)).join(', ')` ved perioden.

- [x] **Trin 4: Prompt v4**

I `packages/prompts/src/social-drafts.ts`: omdøb `socialDraftsDaV3` til `socialDraftsDaV4`, `version: 4`, og tilføj kommentaren `// v4: hvert udkast har også engelsk tekst og grafik til den engelske profil (UK og Europa).` I `system` efter formaterne:

```
Hvert udkast skrives på dansk og på britisk engelsk. Det engelske er samme opslag til vores engelske profil, ikke en ordret oversættelse: det skal lyde naturligt for en britisk læser, med samme tone og regler. Brug storvify.com i stedet for storvify.dk.
```

I `render`, kampagnelinjen viser profilerne (`(kun dansk)`), og sidste afsnit får:

```
Felterne med _en er den engelske udgave. Hører et udkast til en kampagne, der kun er dansk, er felterne med _en tomme.
```

`packages/prompts/src/index.ts`: eksportér `socialDraftsDaV4`.

- [x] **Trin 5: Svarets felter og workeren**

`drafts.ts`, i `DraftsSchema`:

```ts
      caption_en: z.string(),
      headline_en: z.string(),
      body_en: z.string(),
      lines_en: z.array(z.string()),
      slides_en: z.array(z.object({ headline: z.string(), body: z.string() })),
```

og en hjælper:

```ts
/** Den engelske udgave af et udkast med samme felter som den danske. */
export function englishOf(draft: Draft): Draft {
  return { ...draft, caption: draft.caption_en, headline: draft.headline_en, body: draft.body_en, lines: draft.lines_en, slides: draft.slides_en };
}
```

`social-drafts.processor.ts`:
- Kampagnerne vælger også `profiles`. Prompten får `- id …: Jul 2026 (… ) [da, en]: …`.
- "Allerede planlagt" tæller grupper: `select({ id: sql`coalesce(${posts.groupId}, ${posts.id})` })` med `selectDistinct`.
- For hvert udkast:

```ts
        const campaign = campaigns.find((c) => c.id === draft.campaignId);
        const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
          (p) => p === 'da' || draft.caption_en.trim(),
        );
        const groupId = profiles.length > 1 ? randomUUID() : null;
        for (const profile of profiles) {
          const version = profile === 'en' ? englishOf(draft) : draft;
          const media = await this.render(version);
          await this.db.insert(posts).values({
            status: 'draft',
            scheduledAt: copenhagenTime(addDays(monday, draft.day), slotTime(draft.slot)),
            platforms: ['instagram', 'facebook'],
            caption: version.caption.trim(),
            ...media,
            profile,
            groupId,
            bookId: allowed.has(draft.bookId) ? draft.bookId : null,
            ideaId: known.has(draft.ideaId) ? draft.ideaId : null,
            campaignId: running.has(draft.campaignId) ? draft.campaignId : null,
            linkUrl: profile === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA,
          });
        }
```

  `slotTime` kaldes én gang pr. udkast (læg den i en variabel før løkken), så begge udgaver får samme tidspunkt. Workeren har `WEB_URL_EN` fra Task 3.

- [x] **Trin 6: Byg, typecheck, lint, tests**

Kør: `pnpm -F @storvify/shared -F @storvify/prompts -F @storvify/db build && pnpm -r --filter @storvify/worker --filter @storvify/api --filter @storvify/admin typecheck && cd packages/shared && npx vitest run && cd ../../apps/api && npx vitest run src/social`
Forventet: ingen fejl.

- [ ] **Trin 7: Tjek** (kun med udviklerens ja; koster et Claude-kald og laver rigtige udkast)

"Lav udkast nu" under Denne uge → efter et par minutter har ugen udkast med DA og EN, hvert med egen grafik. Et udkast til en kampagne med kun Dansk har kun DA.

- [ ] **Trin 8: Stop: udvikleren committer.**

---

## Fase 4: Resultater pr. profil

### Task 9: Filter og mærke i Resultater

**Filer:**
- Ændr: `packages/shared/src/social-posts.ts`
- Ændr: `packages/db/src/top-posts.ts`
- Ændr: `apps/api/src/social/social.service.ts`
- Ændr: `packages/api-client/src/query-keys.ts`, `hooks.tsx`
- Ændr: `apps/admin/src/routes/social-results.tsx`, i18n
- Test: `apps/api/src/social/social.test.ts`

**Interfaces:**
- Forbruger: `posts.profile` (Task 1).
- Producerer: `SocialResultsFilterSchema.profile?: PostProfile`; `SocialResultPost.profile`; `topPosts(db, since, limit, profile?)`.

- [x] **Trin 1: Skriv den fejlende test**

I `describe('resultater')`:

```ts
  it('kan begrænses til én profil', async () => {
    const da = await social.create({ ...post, bookId: null });
    const en = await social.create({ ...post, bookId: null });
    await db.update(schema.posts).set({ profile: 'en' }).where(eq(schema.posts.id, en.id));
    for (const id of [da.id, en.id]) {
      await db.update(schema.posts).set({ status: 'published', publishedAt: new Date() }).where(eq(schema.posts.id, id));
      await db.insert(schema.postMetrics).values({ postId: id, platform: 'instagram', likes: 1, fetchedAt: new Date() });
    }
    const results = await social.results({ days: 30, profile: 'en' });
    expect(results.top.map((p) => [p.id, p.profile])).toEqual([[en.id, 'en']]);
  });
```

Kør: `cd apps/api && npx vitest run src/social/social.test.ts` → FAIL.

- [x] **Trin 2: Implementér**

- `SocialResultsFilterSchema`: `profile: PostProfileSchema.optional()`. `SocialResultPostSchema`: `profile: PostProfileSchema`.
- `topPosts(db, since, limit, profile?: PostProfile)`: vælg `profile: posts.profile`, og i `where`: `profile ? eq(posts.profile, profile) : undefined` i `and(...)`.
- `results(filter)`: `topPosts(this.db, since, RESULT_POSTS, filter.profile)`.
- `queryKeys.admin.socialResults(days, profile?)` → `['admin', 'social', 'results', days, profile ?? 'all']`; `useSocialResults` sender filteret.
- `social-results.tsx`: anden række `FilterChips` (Alle, Dansk, Engelsk) ved perioden; de bedste opslag får mærket `t(`social.profile.${post.profile}`)`.
- i18n: `"results.profile": "Profil"` / `"Profile"`, `"results.allProfiles": "Alle"` / `"All"`.

Kør testen → PASS.

- [x] **Trin 3: Typecheck, lint og tjek**

Kør: `pnpm -F @storvify/db -F @storvify/shared -F @storvify/api-client build && pnpm -r --filter @storvify/api --filter @storvify/admin --filter @storvify/worker typecheck && pnpm -F @storvify/admin lint`
Forventet: ingen fejl. Åbn `/marketing/results`, skift mellem Alle, Dansk og Engelsk; siden indlæses uden fejl.

- [ ] **Trin 4: Stop: udvikleren committer.**

---

## Rækkefølge og afhængigheder

```
Task 1 → Task 2 → Task 3   (fase 1, kan deployes)
Task 1 → Task 4 → Task 5 → Task 6 → Task 7   (fase 2)
Task 1 + 3 + 4 → Task 8   (fase 3)
Task 1 + 4 → Task 9   (fase 4)
```

Task 6 og 7 hænger sammen (editorens prop) og laves i én omgang.
