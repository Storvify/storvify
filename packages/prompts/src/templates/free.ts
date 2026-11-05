import type { BookTemplate } from '../types';

// Fortæl frit: ingen faste emner. Brugeren indtaler minder, og AI'en finder
// emner og kapitler bagefter (docs/STORY_FLOW.md).
export const freeV1: BookTemplate = {
  id: 'free',
  version: 1,
  name: { da: 'Fortæl frit', en: 'Tell it freely' },
  chapters: [],
};
