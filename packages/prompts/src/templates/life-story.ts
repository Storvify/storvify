import type { BookTemplate } from '../types';

export const lifeStoryV1: BookTemplate = {
  id: 'life-story',
  version: 1,
  name: { da: 'Livshistorie', en: 'Life story' },
  chapters: [
    { key: 'childhood', title: { da: 'Barndom', en: 'Childhood' } },
    { key: 'youth', title: { da: 'Ungdom', en: 'Youth' } },
    { key: 'adulthood', title: { da: 'Voksenliv', en: 'Adulthood' } },
    { key: 'reflections', title: { da: 'Refleksioner', en: 'Reflections' } },
  ],
};
