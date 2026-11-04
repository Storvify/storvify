import type { BookTemplate } from '../types';

export const lifeStoryV1: BookTemplate = {
  id: 'life-story',
  version: 1,
  name: { da: 'Livshistorie', en: 'Life story' },
  chapters: [
    {
      key: 'childhood',
      title: { da: 'Barndom', en: 'Childhood' },
      prompts: {
        da: [
          'Hvor voksede du op, og hvordan så der ud?',
          'Hvem var de vigtigste mennesker omkring dig?',
          'Hvilket minde kan du stadig se tydeligt for dig?',
        ],
        en: [
          'Where did you grow up, and what was it like?',
          'Who were the most important people around you?',
          'Which memory can you still see clearly?',
        ],
      },
    },
    {
      key: 'youth',
      title: { da: 'Ungdom', en: 'Youth' },
      prompts: {
        da: [
          'Hvad fyldte mest, da du var teenager?',
          'Hvem var dine venner, og hvad lavede I?',
          'Hvornår flyttede du hjemmefra, og hvordan var det?',
        ],
        en: [
          'What mattered most to you as a teenager?',
          'Who were your friends, and what did you do together?',
          'When did you leave home, and what was it like?',
        ],
      },
    },
    {
      key: 'adulthood',
      title: { da: 'Voksenliv', en: 'Adulthood' },
      prompts: {
        da: [
          'Hvad arbejdede du med, og hvordan endte du der?',
          'Hvem delte du livet med?',
          'Hvilken beslutning ændrede mest for dig?',
        ],
        en: [
          'What did you work with, and how did you end up there?',
          'Who did you share your life with?',
          'Which decision changed the most for you?',
        ],
      },
    },
    {
      key: 'reflections',
      title: { da: 'Refleksioner', en: 'Reflections' },
      prompts: {
        da: [
          'Hvad er du mest stolt af?',
          'Hvad ville du sige til dig selv som ung?',
          'Hvad har livet lært dig?',
        ],
        en: [
          'What are you most proud of?',
          'What would you tell your younger self?',
          'What has life taught you?',
        ],
      },
    },
  ],
};
