import type { BookTemplate } from '../types';

export const childhoodV1: BookTemplate = {
  id: 'childhood',
  version: 1,
  name: { da: 'Barndom og opvækst', en: 'Childhood and growing up' },
  chapters: [
    {
      key: 'home',
      title: { da: 'Hjemmet', en: 'Home' },
      prompts: {
        da: [
          'Hvad så man, når man kom ind ad døren?',
          'Hvilket rum var dit yndlingssted, og hvorfor?',
          'Hvad kunne man høre og lugte derhjemme?',
        ],
        en: [
          'What did you see when you walked through the door?',
          'Which room was your favourite place, and why?',
          'What could you hear and smell at home?',
        ],
      },
    },
    {
      key: 'family',
      title: { da: 'Familien', en: 'Family' },
      prompts: {
        da: [
          'Hvem boede I sammen med derhjemme?',
          'Hvad lavede I sammen som familie?',
          'Hvem i familien betød mest for dig, og hvorfor?',
        ],
        en: [
          'Who did you live with at home?',
          'What did you do together as a family?',
          'Who in your family meant the most to you, and why?',
        ],
      },
    },
    {
      key: 'school',
      title: { da: 'Skolen', en: 'School' },
      prompts: {
        da: [
          'Hvordan kom du i skole om morgenen?',
          'Hvilken lærer husker du, og hvorfor?',
          'Hvad var du god til, og hvad var svært?',
        ],
        en: [
          'How did you get to school in the morning?',
          'Which teacher do you remember, and why?',
          'What were you good at, and what was hard?',
        ],
      },
    },
    {
      key: 'friends',
      title: { da: 'Leg og venner', en: 'Play and friends' },
      prompts: {
        da: [
          'Hvem legede du med?',
          'Hvad legede I, og hvor?',
          'Hvilket eventyr eller hvilken ballade glemmer du aldrig?',
        ],
        en: [
          'Who did you play with?',
          'What did you play, and where?',
          'Which adventure or bit of mischief will you never forget?',
        ],
      },
    },
  ],
};
