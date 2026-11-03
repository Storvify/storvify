import type { BookTemplate } from '../types';

export const childhoodV1: BookTemplate = {
  id: 'childhood',
  version: 1,
  name: { da: 'Barndom og opvækst', en: 'Childhood and growing up' },
  chapters: [
    { key: 'home', title: { da: 'Hjemmet', en: 'Home' } },
    { key: 'family', title: { da: 'Familien', en: 'Family' } },
    { key: 'school', title: { da: 'Skolen', en: 'School' } },
    { key: 'friends', title: { da: 'Leg og venner', en: 'Play and friends' } },
  ],
};
