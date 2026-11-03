import type { BookTemplate } from '../types';

export const workingLifeV1: BookTemplate = {
  id: 'working-life',
  version: 1,
  name: { da: 'Mit arbejdsliv', en: 'My working life' },
  chapters: [
    { key: 'first-job', title: { da: 'Det første job', en: 'The first job' } },
    { key: 'craft', title: { da: 'Faget', en: 'The craft' } },
    { key: 'colleagues', title: { da: 'Kollegerne', en: 'Colleagues' } },
    { key: 'achievements', title: { da: 'Det, jeg har skabt', en: 'What I built' } },
  ],
};
