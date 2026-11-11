import type { BookTemplate } from '../types';

export const legacyV1: BookTemplate = {
  id: 'legacy',
  version: 1,
  name: { da: 'Det, jeg vil give videre', en: 'What I want to pass on' },
  chapters: [
    {
      key: 'values',
      title: { da: 'Værdier', en: 'Values' },
      prompts: [
        { da: 'Hvad er vigtigst for dig i livet?', en: 'What matters most to you in life?' },
        { da: 'Hvem lærte dig det?', en: 'Who taught you that?' },
        { da: 'Hvornår måtte du stå fast på det?', en: 'When did you have to stand firm on it?' },
      ],
    },
    {
      key: 'advice',
      title: { da: 'Gode råd', en: 'Advice' },
      prompts: [
        {
          da: 'Hvad lærte du for sent, som andre gerne må lære tidligt?',
          en: 'What did you learn too late that others could learn early?',
        },
        {
          da: 'Hvilket råd fik du selv, som du er glad for?',
          en: 'Which advice were you given that you are glad of?',
        },
        {
          da: 'Hvad skal man huske, når det er svært?',
          en: 'What should you remember when things are hard?',
        },
      ],
    },
    {
      key: 'memories',
      title: { da: 'Minder', en: 'Memories' },
      prompts: [
        {
          da: 'Hvilket øjeblik ville du gerne opleve igen?',
          en: 'Which moment would you like to live again?',
        },
        { da: 'Hvem har betydet mest for dig?', en: 'Who has meant the most to you?' },
        {
          da: 'Hvad griner du stadig af, når du tænker tilbage?',
          en: 'What still makes you laugh when you look back?',
        },
      ],
    },
    {
      key: 'wishes',
      title: { da: 'Ønsker for fremtiden', en: 'Wishes for the future' },
      prompts: [
        {
          da: 'Hvad ønsker du for dem, der kommer efter dig?',
          en: 'What do you wish for those who come after you?',
        },
        { da: 'Hvad håber du, de husker om dig?', en: 'What do you hope they remember about you?' },
        { da: 'Hvad drømmer du stadig om?', en: 'What do you still dream of?' },
      ],
    },
  ],
};
