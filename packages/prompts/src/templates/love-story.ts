import type { BookTemplate } from '../types';

export const loveStoryV1: BookTemplate = {
  id: 'love-story',
  version: 1,
  name: { da: 'Vores kærlighedshistorie', en: 'Our love story' },
  chapters: [
    { key: 'meeting', title: { da: 'Da vi mødtes', en: 'When we met' } },
    { key: 'together', title: { da: 'Livet sammen', en: 'Life together' } },
    { key: 'ups-and-downs', title: { da: 'Op- og nedture', en: 'Ups and downs' } },
    { key: 'today', title: { da: 'I dag', en: 'Today' } },
  ],
};
