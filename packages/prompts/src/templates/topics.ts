import type { TemplateTopic } from '../types';

// Emnekataloget, som "Ét kapitel af livet" og "Livshistorie" vælger fra (fra
// version 2). Hvert emne har et hovedspørgsmål, der selv siger, hvilken tid
// det handler om, så intet spørgsmål henviser til et tidligere svar. Har et
// spørgsmål flere formuleringer, vælger api'en mellem dem og lærer af svarene,
// og brugeren kan bytte til en anden (docs/BOOK_PIPELINE.md). Rækkefølgen er
// bogens rækkefølge. Nøglerne ændres ikke, for svar og valg gemmes under dem.
export const topicCatalog: TemplateTopic[] = [
  {
    key: 'core',
    group: 'life',
    title: { da: 'Den historie, du altid fortæller', en: 'The story you always tell' },
    // Dem om børn og oldebørn vises kun til de ældste.
    question: [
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
    prompts: [
      {
        da: 'Hvor er vi, og cirka hvilket år er det?',
        en: 'Where are we, and roughly what year is it?',
      },
      { da: 'Hvor gammel er du på det tidspunkt?', en: 'How old are you at that time?' },
      { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
    ],
  },
  {
    key: 'childhood',
    group: 'youth',
    title: { da: 'Da du var barn', en: 'When you were a child' },
    question: [
      {
        key: 'ten',
        text: {
          da: 'Hvad husker du bedst fra da du var omkring 10 år?',
          en: 'What do you remember best from when you were about 10?',
        },
      },
      {
        key: 'played',
        text: {
          da: 'Hvad legede du helst, da du var barn?',
          en: 'What did you most like to play as a child?',
        },
      },
    ],
    prompts: [
      { da: 'Hvem passede på dig?', en: 'Who looked after you?' },
      { da: 'Hvor var du helst?', en: 'Where did you most like to be?' },
      {
        da: 'Er der en lyd eller lugt, der straks får dig tilbage?',
        en: 'Is there a sound or smell that takes you straight back?',
      },
    ],
  },
  {
    key: 'home',
    group: 'youth',
    title: { da: 'Der, hvor du voksede op', en: 'Where you grew up' },
    question: [
      {
        key: 'looked',
        text: {
          da: 'Hvordan så der ud, der hvor du voksede op?',
          en: 'What was it like where you grew up?',
        },
      },
      {
        key: 'room',
        text: {
          da: 'Hvilket rum i dit barndomshjem kan du stadig gå rundt i for dig?',
          en: 'Which room in your childhood home can you still walk around in your mind?',
        },
      },
    ],
    prompts: [
      { da: 'Hvem boede der?', en: 'Who lived there?' },
      { da: 'Hvad fik I at spise til hverdag?', en: 'What did you eat on an ordinary day?' },
      { da: 'Hvem kom på besøg?', en: 'Who came to visit?' },
    ],
  },
  {
    key: 'school',
    group: 'youth',
    title: { da: 'Dine skoleår', en: 'Your school years' },
    question: [
      {
        key: 'best-worst',
        text: {
          da: 'Hvad var det bedste og det værste ved at gå i skole?',
          en: 'What was the best and the worst thing about school?',
        },
      },
      {
        key: 'teacher',
        text: {
          da: 'Hvilken lærer husker du stadig, og hvorfor?',
          en: 'Which teacher do you still remember, and why?',
        },
      },
    ],
    prompts: [
      { da: 'Hvem sad du ved siden af?', en: 'Who did you sit next to?' },
      { da: 'Hvad lavede I i frikvartererne?', en: 'What did you do at break time?' },
      { da: 'Hvad var du god til?', en: 'What were you good at?' },
    ],
  },
  {
    key: 'teens',
    group: 'youth',
    title: { da: 'Da du var teenager', en: 'When you were a teenager' },
    question: [
      {
        key: 'time',
        text: {
          da: 'Hvad brugte du din tid på, da du var 15-16 år?',
          en: 'What did you spend your time on when you were 15 or 16?',
        },
      },
      {
        key: 'friends',
        text: {
          da: 'Hvem var dine bedste venner som teenager, og hvad lavede I?',
          en: 'Who were your best friends as a teenager, and what did you do together?',
        },
      },
    ],
    prompts: [
      { da: 'Hvilken musik hørte du?', en: 'What music did you listen to?' },
      {
        da: 'Hvad var du uenig med dine forældre om?',
        en: 'What did you disagree with your parents about?',
      },
      { da: 'Hvad drømte du om at blive?', en: 'What did you dream of becoming?' },
    ],
  },
  {
    key: 'leaving-home',
    group: 'adult',
    title: { da: 'Da du flyttede hjemmefra', en: 'When you left home' },
    question: [
      {
        key: 'how',
        text: {
          da: 'Hvordan var det at flytte hjemmefra?',
          en: 'What was it like to leave home?',
        },
      },
      {
        key: 'first-place',
        text: {
          da: 'Hvordan så dit første sted ud, da du flyttede hjemmefra?',
          en: 'What was your first place like when you left home?',
        },
      },
    ],
    prompts: [
      { da: 'Hvor flyttede du hen, og hvorfor?', en: 'Where did you move, and why?' },
      {
        da: 'Hvad var det første, du købte selv?',
        en: 'What was the first thing you bought yourself?',
      },
      { da: 'Hvad savnede du hjemmefra?', en: 'What did you miss from home?' },
    ],
  },
  {
    key: 'love',
    group: 'adult',
    title: { da: 'Dem, du har elsket', en: 'The people you have loved' },
    question: [
      {
        key: 'met',
        text: {
          da: 'Hvordan mødte du den, du har elsket højest?',
          en: 'How did you meet the person you have loved the most?',
        },
      },
      {
        key: 'first',
        text: {
          da: 'Hvem var din første store forelskelse?',
          en: 'Who was your first great love?',
        },
      },
    ],
    prompts: [
      { da: 'Hvad lagde du først mærke til?', en: 'What did you notice first?' },
      {
        da: 'Hvor var I, første gang I var alene sammen?',
        en: 'Where were you the first time you were alone together?',
      },
      { da: 'Hvornår vidste du det?', en: 'When did you know?' },
    ],
  },
  {
    key: 'work',
    group: 'adult',
    title: { da: 'Det, du har arbejdet med', en: 'The work you have done' },
    // Nutid til dem, der står midt i det, datid til de ældste.
    question: [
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
      {
        key: 'first-job',
        text: {
          da: 'Hvad var dit første arbejde, og hvad lærte det dig?',
          en: 'What was your first job, and what did it teach you?',
        },
      },
    ],
    prompts: [
      { da: 'Hvem lærte dig mest?', en: 'Who taught you the most?' },
      {
        da: 'Hvilken dag på arbejdet glemmer du aldrig?',
        en: 'Which day at work will you never forget?',
      },
      { da: 'Hvad var du stolt af?', en: 'What were you proud of?' },
    ],
  },
  {
    key: 'parenthood',
    group: 'adult',
    title: { da: 'Da du blev forælder', en: 'When you became a parent' },
    stages: ['middle', 'senior'],
    question: [
      {
        key: 'became',
        text: {
          da: 'Hvordan var det at blive mor eller far?',
          en: 'What was it like to become a mother or father?',
        },
      },
      {
        key: 'first-days',
        text: {
          da: 'Hvad husker du fra de første dage med dit første barn?',
          en: 'What do you remember from the first days with your first child?',
        },
      },
    ],
    prompts: [
      { da: 'Hvor var du, da du fik det at vide?', en: 'Where were you when you found out?' },
      { da: 'Hvordan var de første nætter?', en: 'What were the first nights like?' },
      { da: 'Hvad overraskede dig mest?', en: 'What surprised you the most?' },
    ],
  },
  {
    key: 'people',
    group: 'life',
    title: { da: 'Dem, der har betydet mest', en: 'The people who mattered most' },
    question: [
      {
        key: 'most',
        text: { da: 'Hvem har betydet mest for dig?', en: 'Who has meant the most to you?' },
      },
      {
        key: 'shaped',
        text: {
          da: 'Hvem har formet dig mest, og hvordan?',
          en: 'Who has shaped you the most, and how?',
        },
      },
    ],
    prompts: [
      { da: 'Hvordan var de?', en: 'What were they like?' },
      { da: 'Hvad sagde de typisk?', en: 'What did they usually say?' },
      { da: 'Hvad har du lært af dem?', en: 'What have you learned from them?' },
    ],
  },
  {
    key: 'the-day',
    group: 'life',
    title: { da: 'En dag, du aldrig glemmer', en: 'A day you never forget' },
    question: [
      {
        key: 'never-forget',
        text: {
          da: 'Hvilken dag i dit liv glemmer du aldrig?',
          en: 'Which day in your life will you never forget?',
        },
      },
      {
        key: 'happiest',
        text: {
          da: 'Hvilken dag var en af de lykkeligste i dit liv?',
          en: 'Which day was one of the happiest of your life?',
        },
      },
    ],
    prompts: [
      { da: 'Hvad skete der helt konkret?', en: 'What happened, exactly?' },
      { da: 'Hvem var der?', en: 'Who was there?' },
      { da: 'Hvordan var vejret den dag?', en: 'What was the weather like that day?' },
    ],
  },
  {
    key: 'turning-point',
    group: 'life',
    title: { da: 'Da dit liv tog en ny retning', en: 'When your life took a new turn' },
    question: [
      {
        key: 'direction',
        text: {
          da: 'Hvornår tog dit liv en anden retning?',
          en: 'When did your life take a different direction?',
        },
      },
      {
        key: 'decision',
        text: {
          da: 'Hvilken beslutning har ændret mest i dit liv?',
          en: 'Which decision has changed your life the most?',
        },
      },
    ],
    prompts: [
      { da: 'Hvad skete der lige før?', en: 'What happened just before?' },
      { da: 'Hvad gjorde du dagen efter?', en: 'What did you do the day after?' },
      {
        da: 'Er der en ting fra den tid, du stadig har?',
        en: 'Is there something from that time that you still have?',
      },
    ],
  },
  {
    key: 'today',
    group: 'life',
    title: { da: 'Det, du ved i dag', en: 'What you know today' },
    question: [
      {
        key: 'self-child',
        stages: ['young'],
        text: {
          da: 'Hvad ved du i dag, som du gerne ville have vidst som barn?',
          en: 'What do you know today that you wish you had known as a child?',
        },
      },
      {
        key: 'self-young',
        stages: ['middle', 'senior'],
        text: {
          da: 'Hvad ved du i dag, som du gerne ville have vidst som ung?',
          en: 'What do you know today that you wish you had known when you were young?',
        },
      },
      {
        key: 'proud',
        text: {
          da: 'Hvad er du mest stolt af, når du ser tilbage?',
          en: 'What are you most proud of when you look back?',
        },
      },
    ],
    prompts: [
      { da: 'Hvad har livet lært dig?', en: 'What has life taught you?' },
      {
        da: 'Hvad håber du, dem der læser det her, tager med?',
        en: 'What do you hope the people reading this take with them?',
      },
    ],
  },
];
