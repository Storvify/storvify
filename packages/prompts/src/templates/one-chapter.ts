import type { BookTemplate } from '../types';
import { topicCatalog } from './topics';

// Standardbogen på 10 sider: én periode af livet fortalt godt, ikke hele livet
// kort. Emnerne følger tragten fra Notion-siden "Spørgsmål og interview":
// kerne → hverdag → mennesker → episode → vendepunkt → mening. Første emne
// vælger selv perioden, så opsætningen ikke behøver spørge om den.
export const oneChapterV1: BookTemplate = {
  id: 'one-chapter',
  version: 1,
  name: { da: 'Ét kapitel af livet', en: 'One chapter of life' },
  chapters: [
    {
      key: 'core',
      title: { da: 'Den historie, du altid fortæller', en: 'The story you always tell' },
      prompts: [
        // Åbneren har flere formuleringer. Dem om børn og oldebørn vises kun
        // til de ældste.
        [
          {
            key: 'great-grandchild',
            stages: ['senior'],
            text: {
              da: 'Hvis dit oldebarn kun må høre én ting fra dit liv, hvad skal det så være?',
              en: 'If your great-grandchild could hear only one thing from your life, what should it be?',
            },
          },
          {
            key: 'asked-again',
            stages: ['senior'],
            text: {
              da: 'Hvad er det, dine børn eller børnebørn altid beder dig fortælle igen?',
              en: 'What do your children or grandchildren always ask you to tell again?',
            },
          },
          {
            key: 'told-most',
            text: {
              da: 'Hvilken historie har du fortalt flest gange i dit liv?',
              en: 'Which story have you told the most times in your life?',
            },
          },
          {
            key: 'think-back',
            text: {
              da: 'Hvilken tid i dit liv tænker du oftest tilbage på?',
              en: 'Which time in your life do you think back on most often?',
            },
          },
          {
            key: 'remembered',
            text: {
              da: 'Hvis kun én historie fra dit liv skulle huskes, hvilken skulle det så være?',
              en: 'If only one story from your life were to be remembered, which should it be?',
            },
          },
        ],
        {
          da: 'Hvor er vi, og cirka hvilket år er det?',
          en: 'Where are we, and roughly what year is it?',
        },
        { da: 'Hvor gammel er du på det tidspunkt?', en: 'How old are you at that time?' },
      ],
    },
    {
      key: 'everyday',
      title: { da: 'Sådan var hverdagen', en: 'What everyday life was like' },
      prompts: [
        {
          da: 'Hvad var det første, du gjorde, når du vågnede?',
          en: 'What was the first thing you did when you woke up?',
        },
        { da: 'Hvor var du det meste af dagen?', en: 'Where did you spend most of the day?' },
        { da: 'Hvad kunne du lugte, høre og se?', en: 'What could you smell, hear and see?' },
      ],
    },
    {
      key: 'people',
      title: { da: 'Dem, der har betydet mest', en: 'The people who mattered most' },
      prompts: [
        {
          da: 'Hvem var vigtigst for dig i den tid?',
          en: 'Who mattered most to you at that time?',
        },
        { da: 'Hvordan var de?', en: 'What were they like?' },
        { da: 'Hvad sagde de typisk?', en: 'What did they usually say?' },
      ],
    },
    {
      key: 'the-day',
      title: { da: 'En dag, du aldrig glemmer', en: 'A day you never forget' },
      prompts: [
        { da: 'Hvad skete der helt konkret?', en: 'What happened, exactly?' },
        { da: 'Hvem var der?', en: 'Who was there?' },
        { da: 'Hvordan var vejret den dag?', en: 'What was the weather like that day?' },
      ],
    },
    {
      key: 'turning-point',
      title: { da: 'Da dit liv tog en ny retning', en: 'When your life took a new turn' },
      prompts: [
        {
          da: 'Var der et øjeblik, hvor alt blev anderledes?',
          en: 'Was there a moment when everything changed?',
        },
        { da: 'Hvad gjorde du dagen efter?', en: 'What did you do the day after?' },
        {
          da: 'Er der en ting fra dengang, du stadig har?',
          en: 'Is there something from back then that you still have?',
        },
      ],
    },
    {
      key: 'today',
      title: { da: 'Det, du ved i dag', en: 'What you know today' },
      prompts: [
        {
          da: 'Hvad ville du sige til dig selv dengang?',
          en: 'What would you tell yourself back then?',
        },
        {
          da: 'Hvad håber du, dem der læser det her, tager med?',
          en: 'What do you hope the people reading this take with them?',
        },
      ],
    },
  ],
};

// Version 2: emnerne vælges fra kataloget i opsætningen. Hvert emne har sit
// eget hovedspørgsmål, så bogen kan spænde over flere perioder, og intet
// spørgsmål peger på "dengang" (docs/STORY_FLOW.md).
export const oneChapterV2: BookTemplate = {
  id: 'one-chapter',
  version: 2,
  name: oneChapterV1.name,
  chapters: topicCatalog,
  choice: {
    suggested: ['core', 'childhood', 'people', 'the-day', 'turning-point', 'today'],
    // Bogen er på 10 sider.
    min: 5,
    max: 8,
  },
};
