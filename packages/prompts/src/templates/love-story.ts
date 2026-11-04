import type { BookTemplate } from '../types';

export const loveStoryV1: BookTemplate = {
  id: 'love-story',
  version: 1,
  name: { da: 'Vores kærlighedshistorie', en: 'Our love story' },
  chapters: [
    {
      key: 'meeting',
      title: { da: 'Da vi mødtes', en: 'When we met' },
      prompts: {
        da: [
          'Hvor og hvordan mødte I hinanden?',
          'Hvad lagde du først mærke til?',
          'Hvornår vidste du, at det var noget særligt?',
        ],
        en: [
          'Where and how did you meet?',
          'What did you notice first?',
          'When did you know it was something special?',
        ],
      },
    },
    {
      key: 'together',
      title: { da: 'Livet sammen', en: 'Life together' },
      prompts: {
        da: [
          'Hvor boede I først, og hvordan var det?',
          'Hvilke vaner og traditioner har I fået?',
          'Hvilke store dage husker du bedst?',
        ],
        en: [
          'Where did you first live, and what was it like?',
          'Which habits and traditions have you made your own?',
          'Which big days do you remember best?',
        ],
      },
    },
    {
      key: 'ups-and-downs',
      title: { da: 'Op- og nedture', en: 'Ups and downs' },
      prompts: {
        da: [
          'Hvad er det sværeste, I har været igennem?',
          'Hvordan kom I videre?',
          'Hvornår har I været allermest lykkelige?',
        ],
        en: [
          'What is the hardest thing you have been through together?',
          'How did you move on?',
          'When have you been happiest?',
        ],
      },
    },
    {
      key: 'today',
      title: { da: 'I dag', en: 'Today' },
      prompts: {
        da: [
          'Hvordan ser en almindelig dag ud for jer nu?',
          'Hvad sætter du mest pris på ved jer to?',
          'Hvad glæder I jer til?',
        ],
        en: [
          'What does an ordinary day look like for you now?',
          'What do you value most about the two of you?',
          'What are you looking forward to?',
        ],
      },
    },
  ],
};
