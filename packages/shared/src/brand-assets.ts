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

/** Højst så mange tegn i et brand-elements beskrivelse. */
export const BRAND_ASSET_DESCRIPTION_MAX = 300;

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
    description: z.string().trim().min(1).max(BRAND_ASSET_DESCRIPTION_MAX),
    background: BrandBackgroundSchema,
    placement: BrandPlacementSchema.nullable(),
  })
  .refine(placementFitsKind, { path: ['placement'] });
export type CreateBrandAsset = z.infer<typeof CreateBrandAssetSchema>;

// Slags kan ikke ændres; api'en tjekker placeringen mod rækkens slags.
export const UpdateBrandAssetSchema = z.object({
  description: z.string().trim().min(1).max(BRAND_ASSET_DESCRIPTION_MAX),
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
  // Hvor tydeligt elementet står: soft, medium eller strong. Andet giver standarden.
  accentLevel: string;
  backdropLevel: string;
}

// Faste trin, så AI'en kan variere uden at bryde den røde tråd. Standarden
// (tom eller ukendt) er som før trinnene: accenten fuld, backdrop 18 %.
const ACCENT_OPACITY: Record<string, number> = { soft: 0.5, medium: 0.75, strong: 1 };
const BACKDROP_OPACITY: Record<string, number> = { soft: 0.12, medium: 0.18, strong: 0.28 };

export type SlideBackground = 'light' | 'dark';

/** URL'erne, grafikken lægger på pladserne. Tom streng: pladsen er tom. */
export interface BrandProps extends Record<string, unknown> {
  logo: string;
  accent: string;
  backdrop: string;
  accentOpacity: number;
  backdropOpacity: number;
}

/**
 * Filerne på pladserne for én baggrund. Et logo lavet til netop baggrunden
 * (fx bordeaux på creme) går forud for et til begge. Logoet er Claudes valg
 * blandt dem, ellers det første; findes intet, står
 * teksten "Storvify". Et element bruges kun, når det har den rigtige
 * placering og passer til baggrunden. Backdrop kun, når withBackdrop.
 * Elementernes synlighed følger de faste trin.
 */
export function brandFor(
  assets: BrandAsset[],
  choice: BrandChoice,
  background: SlideBackground,
  withBackdrop: boolean,
): BrandProps {
  const fits = (a: BrandAsset) => a.background === 'any' || a.background === background;
  const fitting = assets.filter((a) => a.kind === 'logo' && fits(a));
  const exact = fitting.filter((a) => a.background === background);
  const logos = exact.length > 0 ? exact : fitting;
  const logo = logos.find((a) => a.id === choice.logoId) ?? logos[0];
  const element = (id: string, placement: BrandPlacement) =>
    assets.find((a) => a.id === id && a.kind === 'element' && a.placement === placement && fits(a))?.url ?? '';
  return {
    logo: logo?.url ?? '',
    accent: element(choice.accentId, 'accent'),
    backdrop: withBackdrop ? element(choice.backdropId, 'backdrop') : '',
    accentOpacity: ACCENT_OPACITY[choice.accentLevel] ?? 1,
    backdropOpacity: BACKDROP_OPACITY[choice.backdropLevel] ?? 0.18,
  };
}
