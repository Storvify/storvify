import type { BookTemplate } from '../types';
import { topicCatalog } from './topics';
import { broadTopicCatalog } from './topics-broad';
import { openTopicCatalog } from './topics-open';

export const lifeStoryV1: BookTemplate = {
  id: 'life-story',
  version: 1,
  name: { da: 'Livshistorie', en: 'Life story' },
  chapters: [
    {
      key: 'childhood',
      title: { da: 'Barndom', en: 'Childhood' },
      prompts: [
        {
          da: 'Hvor voksede du op, og hvordan så der ud?',
          en: 'Where did you grow up, and what was it like?',
        },
        {
          da: 'Hvem var de vigtigste mennesker omkring dig?',
          en: 'Who were the most important people around you?',
        },
        {
          da: 'Hvilket minde kan du stadig se tydeligt for dig?',
          en: 'Which memory can you still see clearly?',
        },
      ],
    },
    {
      key: 'youth',
      title: { da: 'Ungdom', en: 'Youth' },
      prompts: [
        {
          da: 'Hvad fyldte mest, da du var teenager?',
          en: 'What mattered most to you as a teenager?',
        },
        {
          da: 'Hvem var dine venner, og hvad lavede I?',
          en: 'Who were your friends, and what did you do together?',
        },
        {
          da: 'Hvornår flyttede du hjemmefra, og hvordan var det?',
          en: 'When did you leave home, and what was it like?',
        },
      ],
    },
    {
      key: 'adulthood',
      title: { da: 'Voksenliv', en: 'Adulthood' },
      prompts: [
        // Nutid til dem, der står midt i det, datid til de ældste.
        [
          {
            key: 'work-now',
            stages: ['young', 'middle'],
            text: {
              da: 'Hvad arbejder du med, og hvordan endte du der?',
              en: 'What do you work with, and how did you end up there?',
            },
          },
          {
            key: 'work-then',
            stages: ['senior'],
            text: {
              da: 'Hvad arbejdede du med, og hvordan endte du der?',
              en: 'What did you work with, and how did you end up there?',
            },
          },
        ],
        [
          {
            key: 'partner-now',
            stages: ['young', 'middle'],
            text: { da: 'Hvem deler du livet med?', en: 'Who do you share your life with?' },
          },
          {
            key: 'partner-then',
            stages: ['senior'],
            text: { da: 'Hvem delte du livet med?', en: 'Who did you share your life with?' },
          },
        ],
        {
          da: 'Hvilken beslutning ændrede mest for dig?',
          en: 'Which decision changed the most for you?',
        },
      ],
    },
    {
      key: 'reflections',
      title: { da: 'Refleksioner', en: 'Reflections' },
      prompts: [
        { da: 'Hvad er du mest stolt af?', en: 'What are you most proud of?' },
        [
          {
            key: 'self-child',
            stages: ['young'],
            text: {
              da: 'Hvad ville du sige til dig selv som barn?',
              en: 'What would you tell yourself as a child?',
            },
          },
          {
            key: 'self-young',
            stages: ['middle', 'senior'],
            text: {
              da: 'Hvad ville du sige til dig selv som ung?',
              en: 'What would you tell your younger self?',
            },
          },
        ],
        { da: 'Hvad har livet lært dig?', en: 'What has life taught you?' },
      ],
    },
  ],
};

// Version 2: emnerne vælges fra kataloget i opsætningen (docs/STORY_FLOW.md).
export const lifeStoryV2: BookTemplate = {
  id: 'life-story',
  version: 2,
  name: lifeStoryV1.name,
  chapters: topicCatalog,
  choice: {
    suggested: [
      'childhood',
      'teens',
      'leaving-home',
      'love',
      'work',
      'parenthood',
      'people',
      'turning-point',
      'today',
    ],
    // Hele livet på 20 sider bærer ikke færre. 'parenthood' foreslås ikke til
    // unge, så forslaget er 9 emner for at give alle mindst 8.
    min: 8,
    max: topicCatalog.length,
  },
};

// Version 3: emnerne er åbne. Hvert emne har ét åbent hovedspørgsmål og en
// liste med idéer, og man fortæller frit, før AI'en spørger ind
// (templates/topics-open.ts). Emnerne vælges som i version 2.
export const lifeStoryV3: BookTemplate = {
  ...lifeStoryV2,
  version: 3,
  chapters: openTopicCatalog,
};

// Version 4: emnerne er brede. Hvert emne har tre brede hovedspørgsmål med
// hver tre idéer, så man ikke står over for hele emnet på første trin
// (templates/topics-broad.ts). Emnerne vælges som i version 2. Bogen kan
// skifte til de åbne emner fra version 3 og tilbage (`open`); skiftet gælder
// emnerne uden svar (docs/STORY_FLOW.md, "To måder at fortælle på").
export const lifeStoryV4: BookTemplate = {
  ...lifeStoryV2,
  version: 4,
  chapters: broadTopicCatalog,
  open: openTopicCatalog,
};
