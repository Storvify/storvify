import type { BookTemplate } from '../types';

export const legacyV1: BookTemplate = {
  id: 'legacy',
  version: 1,
  name: { da: 'Det, jeg vil give videre', en: 'What I want to pass on' },
  chapters: [
    { key: 'values', title: { da: 'Værdier', en: 'Values' } },
    { key: 'advice', title: { da: 'Gode råd', en: 'Advice' } },
    { key: 'memories', title: { da: 'Minder', en: 'Memories' } },
    { key: 'wishes', title: { da: 'Ønsker for fremtiden', en: 'Wishes for the future' } },
  ],
};
