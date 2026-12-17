import { z } from 'zod';

/**
 * Vores fotobibliotek (stock_photos): håndvalgte fotos, AI-udkastene lægger
 * bag teksten i grafikken (docs/superpowers/specs/2026-12-07-fotobibliotek-design.md).
 */
export const StockPhotoSourceSchema = z.enum(['pexels', 'unsplash', 'istock', 'own', 'other']);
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
  // Foretrækkes af Claude, når fotoet passer til opslaget.
  isPremium: z.boolean(),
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

/**
 * Linket til fotoet hos Pexels ud fra filnavnet på en download derfra:
 * pexels-<brugernavn>-<id>.jpg (ældre: pexels-photo-<id>.jpeg). Siden
 * /photo/<id>/ findes uden titlen i stien. null, når navnet ikke er fra Pexels.
 */
export function pexelsUrlFromFileName(name: string): string | null {
  const id = /^pexels-(?:.+-)?(\d+)(?: \(\d+\))?\.[a-z]+$/i.exec(name)?.[1];
  return id ? `https://www.pexels.com/photo/${id}/` : null;
}

export const CreateStockPhotoSchema = z.object({
  // Kun stien, api'en selv har udstedt: library/<uuid>.jpg.
  path: z.string().regex(new RegExp(`^${STOCK_PHOTO_PREFIX}[0-9a-f-]{36}\\.jpg$`)),
  source: StockPhotoSourceSchema,
  sourceUrl: z.url().nullable(),
  // Valgt ved upload. Mangler den, er et foto fra iStock premium.
  isPremium: z.boolean().optional(),
});
export type CreateStockPhoto = z.infer<typeof CreateStockPhotoSchema>;

/** Højst så mange tegn i et fotos beskrivelse. */
export const STOCK_PHOTO_DESCRIPTION_MAX = 500;

export const UpdateStockPhotoSchema = z.object({
  description: z.string().trim().min(1).max(STOCK_PHOTO_DESCRIPTION_MAX),
  hasPeople: z.boolean(),
  // Valgfri, så en ældre admin-bundle uden feltet ikke nulstiller det.
  isPremium: z.boolean().optional(),
  source: StockPhotoSourceSchema,
  sourceUrl: z.url().nullable(),
  status: z.enum(['ready', 'archived']),
});
export type UpdateStockPhoto = z.infer<typeof UpdateStockPhotoSchema>;

/**
 * Ny rækkefølge i et bibliotek (fotos, logoer eller elementer) efter træk og
 * slip: alle id'er i den rækkefølge, de skal vises. Det første vises først.
 */
export const ReorderLibrarySchema = z.object({ ids: z.array(z.uuid()).min(1).max(2000) });
export type ReorderLibrary = z.infer<typeof ReorderLibrarySchema>;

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

// Opsætningen af tekst og foto på et billede (prompt social-drafts v15).
// overlay: teksten nederst på fotoet med en fade fra bunden. split: fotoet øverst, teksten på
// creme under. frame: fotoet som et fremkaldt billede. label: fotoet fylder
// alt, teksten i en creme mærkat. type: stor tekst på bordeaux, fotoet som kort.
// Baggrunde er kun bordeaux eller creme, aldrig koral.
export const SLIDE_LAYOUTS = ['overlay', 'split', 'frame', 'label', 'type'] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

/**
 * Opsætningen, et bud får. Uden foto kun overlay eller type, for de andre
 * bygger på fotoet. Et ukendt valg giver split med foto og overlay uden.
 * Teksten dækker ikke det centrale i fotoet: overlay står nederst
 * (compositions.tsx), og prompten vælger kun overlay, når bunden er fri.
 */
export function slideLayout(wanted: string, hasPhoto: boolean): SlideLayout {
  const layout = (SLIDE_LAYOUTS as readonly string[]).includes(wanted) ? (wanted as SlideLayout) : null;
  if (!hasPhoto) return layout === 'type' ? 'type' : 'overlay';
  return layout ?? 'split';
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
 * redigering blev forsøgt og fravalgt (til beskeden i Google Chat). Kastede
 * edit eller check, står fejlen i error, så kalderen kan logge den.
 */
export async function resolvePhoto(
  choice: PhotoChoice,
  deps: {
    edit: (url: string, instruction: string) => Promise<string>;
    check: (original: string, edited: string, instruction: string) => Promise<boolean>;
  },
): Promise<{ src: string; edited: boolean; rejected: boolean; error?: unknown }> {
  const original = { src: choice.photo.url, edited: false };
  if (!choice.edit) return { ...original, rejected: false };
  try {
    const edited = await deps.edit(choice.photo.url, choice.edit);
    if (await deps.check(choice.photo.url, edited, choice.edit)) return { src: edited, edited: true, rejected: false };
  } catch (error) {
    // Fejler Flux eller tjekket, bruges originalen; kalderen får fejlen og logger den.
    return { ...original, rejected: true, error };
  }
  return { ...original, rejected: true };
}
