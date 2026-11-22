import { z } from 'zod';
import { quoteInSource } from './facts';
import type { BookTemplateId } from './template';

/**
 * Bogen bliver skrevet (docs/BOOK_PIPELINE.md, fase 4-6). Kapitlerne gemmes
 * som afsnit med id, så faktatjek, editor, PDF og lyd peger på det samme.
 */

/** writing: Opus skriver. written: alle kapitler er skrevet og tjekket med kode. */
export const WritingStatusSchema = z.enum(['writing', 'written', 'failed']);
export type WritingStatus = z.infer<typeof WritingStatusSchema>;

export const ParagraphSchema = z.object({
  id: z.string(),
  text: z.string(),
  // Fakta, afsnittet bygger på. Tom for en overgang uden fakta.
  factIds: z.array(z.uuid()),
});
export type Paragraph = z.infer<typeof ParagraphSchema>;

/**
 * Bogens længde i ord, som kunden køber den: mindst så mange. En side er
 * ca. 250 ord. Bogtypen bestemmer længden, og prisen følger den (pricing.ts).
 */
export const TARGET_WORDS: Record<BookTemplateId, number> = {
  'one-chapter': 2500,
  'life-story': 5000,
  legacy: 2500,
  free: 2500,
};

/** Hvor meget et kapitel må afvige fra sit ordtal. */
export const LENGTH_TOLERANCE = 0.15;

export const ChapterIssueSchema = z.object({
  kind: z.enum([
    'length',
    'unknown_name',
    'unknown_year',
    'quote_not_found',
    'unused_fact',
    'banned',
    // Klammer i teksten: en note eller pladsholder til forfatteren (#99).
    'note',
    // Fase 5b: en påstand, Jev ikke finder i afsnittets fakta og svar.
    'unsupported_claim',
    // Fase 5c: dommeren vil have afsnittet skrevet om, eller giver et mål 1-2.
    'quality',
  ]),
  paragraphId: z.string().nullable(),
  detail: z.string(),
});
export type ChapterIssue = z.infer<typeof ChapterIssueSchema>;

/**
 * De rettelser fra AI'en, der må lægges ind i et kapitel: afsnittet må rettes,
 * og rettelsen har tekst. En rettelse uden tekst er modellens måde at slette
 * et afsnit på, og et afsnit kan ikke slettes: det ville stå tomt i bogen.
 * Så bliver det oprindelige afsnit stående.
 */
export function usableRevisions<T extends { id: string; text: string }>(
  revised: readonly T[],
  allowed: ReadonlySet<string>,
): T[] {
  return revised.filter((r) => allowed.has(r.id) && r.text.trim() !== '');
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// En note eller pladsholder til forfatteren i klammer, også uden slutklamme (#99).
const NOTE = /\[[^\]]*\]?|\]/g;

/**
 * Sikkerhedsnet for noter til forfatteren (#99): fjerner klammer og det, der
 * står i dem, og afsnit, der kun var en note. Bruges efter sidste rettelse,
 * så en note aldrig når smagsprøven eller oplæsningen.
 */
export function stripNotes(paragraphs: Paragraph[]): Paragraph[] {
  return paragraphs
    .map((p) => ({
      ...p,
      text: p.text.replace(NOTE, '').replace(/ {2,}/g, ' ').replace(/ +([.,!?;:])/g, '$1').trim(),
    }))
    .filter((p) => p.text !== '');
}

// Ord med stort begyndelsesbogstav, der ikke er navne. "I" er 2. person flertal.
const NOT_NAMES = new Set(['I']);

/**
 * Kodetjekket af et kapitel (fase 5a). Gratis og deterministisk: længde,
 * navne og årstal, der ikke findes i fakta eller svar, citater der ikke står
 * ordret i svarene, fakta fra dispositionen, der ikke er brugt, forbudte
 * ord og noter til forfatteren i klammer. Tjekket finder kun mistanker; Opus
 * retter dem i fase 5d.
 */
export function checkChapter(chapter: {
  paragraphs: Paragraph[];
  targetWords: number;
  // Al tekst, et navn eller årstal må komme fra: fakta og svarene.
  knownText: string;
  // Svarene, et ordret citat skal stå i.
  sources: string[];
  // Begivenheder og citater, dispositionen har lagt i kapitlet.
  requiredFactIds: string[];
  banned: readonly string[];
}): ChapterIssue[] {
  const issues: ChapterIssue[] = [];
  const known = chapter.knownText.toLowerCase();

  const words = chapter.paragraphs.reduce((sum, p) => sum + countWords(p.text), 0);
  if (Math.abs(words - chapter.targetWords) > chapter.targetWords * LENGTH_TOLERANCE) {
    issues.push({ kind: 'length', paragraphId: null, detail: `${words} / ${chapter.targetWords}` });
  }

  for (const p of chapter.paragraphs) {
    // Et ord med stort bogstav midt i en sætning er et navn på dansk.
    for (const match of p.text.matchAll(/(?<![.!?:]\s|^|["„“])\b(\p{Lu}[\p{L}-]+)/gu)) {
      const name = match[1]!;
      if (!NOT_NAMES.has(name) && !known.includes(name.toLowerCase())) {
        issues.push({ kind: 'unknown_name', paragraphId: p.id, detail: name });
      }
    }
    for (const match of p.text.matchAll(/\b(1[89]\d\d|20\d\d)\b/g)) {
      if (!known.includes(match[1]!)) {
        issues.push({ kind: 'unknown_year', paragraphId: p.id, detail: match[1]! });
      }
    }
    for (const match of p.text.matchAll(/[„"“]([^"“”„]{8,})["”“]/g)) {
      if (!chapter.sources.some((source) => quoteInSource(match[1]!, source))) {
        issues.push({ kind: 'quote_not_found', paragraphId: p.id, detail: match[1]! });
      }
    }
    const note = p.text.match(NOTE);
    if (note) issues.push({ kind: 'note', paragraphId: p.id, detail: note[0] });
    const lower = p.text.toLowerCase();
    for (const phrase of chapter.banned) {
      if (lower.includes(phrase.toLowerCase())) {
        issues.push({ kind: 'banned', paragraphId: p.id, detail: phrase });
      }
    }
  }

  const used = new Set(chapter.paragraphs.flatMap((p) => p.factIds));
  for (const id of chapter.requiredFactIds) {
    if (!used.has(id)) issues.push({ kind: 'unused_fact', paragraphId: null, detail: id });
  }
  return issues;
}
