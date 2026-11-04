import type { BookTemplate } from '../types';

export const legacyV1: BookTemplate = {
  id: 'legacy',
  version: 1,
  name: { da: 'Det, jeg vil give videre', en: 'What I want to pass on' },
  chapters: [
    {
      key: 'values',
      title: { da: 'Værdier', en: 'Values' },
      prompts: {
        da: [
          'Hvad er vigtigst for dig i livet?',
          'Hvem lærte dig det?',
          'Hvornår måtte du stå fast på det?',
        ],
        en: [
          'What matters most to you in life?',
          'Who taught you that?',
          'When did you have to stand firm on it?',
        ],
      },
    },
    {
      key: 'advice',
      title: { da: 'Gode råd', en: 'Advice' },
      prompts: {
        da: [
          'Hvad lærte du for sent, som andre gerne må lære tidligt?',
          'Hvilket råd fik du selv, som du er glad for?',
          'Hvad skal man huske, når det er svært?',
        ],
        en: [
          'What did you learn too late that others could learn early?',
          'Which advice were you given that you are glad of?',
          'What should you remember when things are hard?',
        ],
      },
    },
    {
      key: 'memories',
      title: { da: 'Minder', en: 'Memories' },
      prompts: {
        da: [
          'Hvilket øjeblik ville du gerne opleve igen?',
          'Hvem har betydet mest for dig?',
          'Hvad griner du stadig af, når du tænker tilbage?',
        ],
        en: [
          'Which moment would you like to live again?',
          'Who has meant the most to you?',
          'What still makes you laugh when you look back?',
        ],
      },
    },
    {
      key: 'wishes',
      title: { da: 'Ønsker for fremtiden', en: 'Wishes for the future' },
      prompts: {
        da: [
          'Hvad ønsker du for dem, der kommer efter dig?',
          'Hvad håber du, de husker om dig?',
          'Hvad drømmer du stadig om?',
        ],
        en: [
          'What do you wish for those who come after you?',
          'What do you hope they remember about you?',
          'What do you still dream of?',
        ],
      },
    },
  ],
};
