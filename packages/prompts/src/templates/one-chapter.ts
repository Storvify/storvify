import { OWN_PERIOD, OWN_PERIOD_MINUTES } from '@storvify/shared';
import type { BookTemplate, TemplateTopic } from '../types';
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

// Version 3: bogen handler om én periode af livet, ikke emner fra hele livet.
// Man vælger perioden (eller finder selv på en og giver den et navn), og
// bogen får fem kapitler: perioden og fire faste kapitler om den tid
// (docs/STORY_FLOW.md, "Perioden"). De faste kapitler har deres egne nøgler,
// så bankens reservespørgsmål til kataloget ikke trækker bogen ud af perioden.

// Perioderne genbruger katalogets emner og spørgsmål. To får en titel, der
// passer til én periode i stedet for hele livet.
function period(key: string, title?: TemplateTopic['title']): TemplateTopic {
  const topic = topicCatalog.find((item) => item.key === key);
  if (!topic) throw new Error(`Unknown catalog topic: ${key}`);
  return title ? { ...topic, title } : topic;
}

// Ét hovedspørgsmål med sine egne ledetråde.
function ask(
  key: string,
  da: string,
  en: string,
  prompts: [string, string][],
): NonNullable<TemplateTopic['questions']>[number] {
  return [{ key, text: { da, en }, prompts: prompts.map(([pda, pen]) => ({ da: pda, en: pen })) }];
}

export const oneChapterV3: BookTemplate = {
  id: 'one-chapter',
  version: 3,
  name: oneChapterV1.name,
  chapters: [
    period('childhood'),
    period('teens'),
    period('love', { da: 'Da du fandt kærligheden', en: 'When you found love' }),
    period('work', { da: 'Dit arbejdsliv', en: 'Your working life' }),
    period('parenthood'),
    {
      // Brugerens egen periode. {name} er det navn, brugeren har givet den.
      // Man fortæller frit, og de opfølgende spørgsmål fylder emnets trin,
      // når der er fortalt OWN_PERIOD_MINUTES.
      key: OWN_PERIOD,
      title: { da: 'Din egen periode', en: 'Your own period' },
      followUpMinutes: OWN_PERIOD_MINUTES,
      questions: [{ da: 'Fortæl om {name}', en: 'Tell us about {name}' }],
      prompts: [
        { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
        { da: 'Hvem er med?', en: 'Who is there?' },
        { da: 'Hvorfor husker du netop den tid?', en: 'Why do you remember that time in particular?' },
      ],
    },
    {
      key: 'period-everyday',
      title: { da: 'Hverdagen i den tid', en: 'Everyday life back then' },
      questions: [
        ask('ordinary-day', 'Hvordan så en helt almindelig dag ud i den tid?', 'What did an ordinary day look like back then?', [
          ['Hvad var det første, du gjorde om morgenen?', 'What was the first thing you did in the morning?'],
          ['Hvor var du det meste af dagen?', 'Where did you spend most of the day?'],
          ['Hvordan sluttede dagen?', 'How did the day end?'],
        ]),
        ask('period-home', 'Hvor boede du i den tid, og hvordan så der ud?', 'Where did you live back then, and what was it like?', [
          ['Hvordan så der ud indenfor?', 'What did it look like inside?'],
          ['Hvad kunne du se fra vinduet?', 'What could you see from the window?'],
          ['Hvad kunne du lugte og høre?', 'What could you smell and hear?'],
        ]),
        ask('period-filled', 'Hvad fyldte mest for dig i den tid?', 'What took up most of your thoughts back then?', [
          ['Hvad brugte du din tid på?', 'What did you spend your time on?'],
          ['Hvad glædede du dig til?', 'What did you look forward to?'],
          ['Hvad bekymrede du dig om?', 'What did you worry about?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'period-people',
      title: { da: 'Menneskene i den tid', en: 'The people back then' },
      questions: [
        ask('period-most', 'Hvem betød mest for dig i den tid?', 'Who meant the most to you back then?', [
          ['Hvordan mødte I hinanden?', 'How did you meet?'],
          ['Hvordan var de som mennesker?', 'What were they like as people?'],
          ['Hvad lavede I sammen?', 'What did you do together?'],
        ]),
        ask('period-taught', 'Hvem lærte dig noget i den tid, som du stadig bruger?', 'Who taught you something back then that you still use?', [
          ['Hvad lærte de dig?', 'What did they teach you?'],
          ['Hvordan gjorde de det?', 'How did they do it?'],
          ['Hvad sagde de typisk?', 'What did they usually say?'],
        ]),
        ask('period-laughed', 'Hvem grinede du mest sammen med i den tid?', 'Who did you laugh with the most back then?', [
          ['Hvad grinede I af?', 'What did you laugh about?'],
          ['Hvor var I?', 'Where were you?'],
          ['Ser I stadig hinanden?', 'Do you still see each other?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'period-day',
      title: { da: 'En dag, du aldrig glemmer', en: 'A day you never forget' },
      questions: [
        ask('period-clear', 'Hvilken dag fra den tid kan du stadig se tydeligt for dig?', 'Which day from that time can you still see clearly?', [
          ['Hvad skete der helt konkret?', 'What happened, exactly?'],
          ['Hvem var der?', 'Who was there?'],
          ['Hvordan var vejret den dag?', 'What was the weather like that day?'],
        ]),
        ask('period-funniest', 'Hvad var det sjoveste, der skete i den tid?', 'What was the funniest thing that happened back then?', [
          ['Hvem var med?', 'Who was there?'],
          ['Hvordan startede det?', 'How did it start?'],
          ['Hvem fortæller du det til i dag?', 'Who do you tell it to today?'],
        ]),
        ask('period-changed', 'Var der et øjeblik i den tid, hvor alt blev anderledes?', 'Was there a moment back then when everything changed?', [
          ['Hvad skete der?', 'What happened?'],
          ['Hvad gjorde du dagen efter?', 'What did you do the day after?'],
          ['Hvad ændrede det for dig?', 'What did it change for you?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'period-today',
      title: { da: 'Det, du ved i dag', en: 'What you know today' },
      questions: [
        ask('period-tell-self', 'Hvad ville du sige til dig selv i den tid, hvis du kunne?', 'What would you tell yourself back then, if you could?', [
          ['Hvad skulle du have gjort mere af?', 'What should you have done more of?'],
          ['Hvad skulle du ikke have bekymret dig om?', 'What should you not have worried about?'],
          ['Hvad gjorde du rigtigt?', 'What did you get right?'],
        ]),
        ask('period-kept', 'Hvad har du taget med dig fra den tid?', 'What have you taken with you from that time?', [
          ['En vane eller et ord, du stadig bruger?', 'A habit or a phrase you still use?'],
          ['En ting, du stadig har?', 'Something you still have?'],
          ['Noget, du ser anderledes på i dag?', 'Something you see differently today?'],
        ]),
        ask('period-readers', 'Hvad håber du, dem der læser det her, tager med sig?', 'What do you hope the people reading this take with them?', [
          ['Hvem tænker du på, når du fortæller?', 'Who are you thinking of as you tell this?'],
          ['Hvad skal de vide om dig?', 'What should they know about you?'],
          ['Hvad skal de huske?', 'What should they remember?'],
        ]),
      ],
      prompts: [],
    },
  ],
  period: {
    periods: ['childhood', 'teens', 'love', 'work', 'parenthood'],
    own: OWN_PERIOD,
    fixed: ['period-everyday', 'period-people', 'period-day', 'period-today'],
    // De faste kapitler hedder noget om den valgte periode, så hele bogens
    // indhold følger perioden. Brugerens egen periode beholder titlerne ovenfor
    // ("… i den tid"), for et navn, brugeren selv har skrevet, kan ikke bøjes.
    titles: {
      childhood: {
        'period-everyday': { da: 'Hverdagen som barn', en: 'Everyday life as a child' },
        'period-people': { da: 'Menneskene i din barndom', en: 'The people of your childhood' },
        'period-day': { da: 'En dag fra din barndom', en: 'A day from your childhood' },
        'period-today': { da: 'Det, barndommen lærte dig', en: 'What your childhood taught you' },
      },
      teens: {
        'period-everyday': { da: 'Hverdagen som teenager', en: 'Everyday life as a teenager' },
        'period-people': { da: 'Menneskene i dine teenageår', en: 'The people of your teenage years' },
        'period-day': { da: 'En dag fra dine teenageår', en: 'A day from your teenage years' },
        'period-today': { da: 'Det, teenageårene lærte dig', en: 'What your teenage years taught you' },
      },
      love: {
        'period-everyday': { da: 'Jeres hverdag sammen', en: 'Your everyday life together' },
        'period-people': { da: 'Menneskene omkring jer', en: 'The people around you' },
        'period-day': { da: 'En dag med jer to', en: 'A day with the two of you' },
        'period-today': { da: 'Det, kærligheden lærte dig', en: 'What love taught you' },
      },
      work: {
        'period-everyday': { da: 'Hverdagen på arbejdet', en: 'Everyday life at work' },
        'period-people': { da: 'Kollegerne og de andre', en: 'Your colleagues and the others' },
        'period-day': { da: 'En dag på jobbet, du aldrig glemmer', en: 'A day at work you never forget' },
        'period-today': { da: 'Det, arbejdslivet lærte dig', en: 'What your working life taught you' },
      },
      parenthood: {
        'period-everyday': { da: 'Hverdagen med børn', en: 'Everyday life with children' },
        'period-people': { da: 'Menneskene omkring familien', en: 'The people around your family' },
        'period-day': { da: 'En dag som forælder, du aldrig glemmer', en: 'A day as a parent you never forget' },
        'period-today': { da: 'Det, det lærte dig at blive forælder', en: 'What becoming a parent taught you' },
      },
    },
  },
};
