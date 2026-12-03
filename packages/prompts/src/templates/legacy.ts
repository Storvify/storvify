import type { BookTemplate, TemplateTopic } from '../types';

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

// Version 2: fem faste kapitler med tre hovedspørgsmål hver, ligesom Ét
// kapitel af livet. Version 1 havde kun emnernes titler, så næsten alt blev
// fortalt på AI'ens opfølgende spørgsmål. Hvert spørgsmål beder om en episode,
// fordi skriverammen kræver, at værdier og råd står i noget, der er sket, og
// første kapitel spørger, hvem bogen er til, fordi den skrives til dem som
// "du". Nye nøgler, så bankens reservespørgsmål til kataloget ikke kommer med.

// Ét hovedspørgsmål med sine egne ledetråde (samme form som i one-chapter.ts).
function ask(
  key: string,
  da: string,
  en: string,
  prompts: [string, string][],
): NonNullable<TemplateTopic['questions']>[number] {
  return [{ key, text: { da, en }, prompts: prompts.map(([pda, pen]) => ({ da: pda, en: pen })) }];
}

export const legacyV2: BookTemplate = {
  id: 'legacy',
  version: 2,
  name: legacyV1.name,
  chapters: [
    {
      key: 'legacy-reader',
      title: { da: 'Til dig, der læser', en: 'To you, reading this' },
      questions: [
        ask('who', 'Hvem fortæller du det her til?', 'Who are you telling this to?', [
          ['Hvad hedder de?', 'What are their names?'],
          ['Hvad er de for dig?', 'What are they to you?'],
          ['Hvor gamle er de nu?', 'How old are they now?'],
        ]),
        ask('why-now', 'Hvorfor vil du fortælle dem det nu?', 'Why do you want to tell them now?', [
          ['Skete der noget, der fik dig i gang?', 'Did something happen that got you started?'],
          ['Hvad vil du ikke have, at de går glip af?', "What don't you want them to miss?"],
          ['Hvad har du aldrig fået sagt?', 'What have you never got round to saying?'],
        ]),
        ask('best-memory', 'Hvad er dit bedste minde med dem?', 'What is your best memory with them?', [
          ['Hvor var I?', 'Where were you?'],
          ['Hvad lavede I?', 'What were you doing?'],
          ['Hvad sagde de?', 'What did they say?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'legacy-shaped',
      title: { da: 'Det, der har formet mig', en: 'What shaped me' },
      questions: [
        ask('taught', 'Hvem lærte dig det, der betyder mest for dig?', 'Who taught you what matters most to you?', [
          ['Hvad lærte de dig?', 'What did they teach you?'],
          ['Hvordan gjorde de det?', 'How did they do it?'],
          ['Hvad sagde de typisk?', 'What did they usually say?'],
        ]),
        ask('stood-firm', 'Fortæl om en gang, hvor du måtte stå fast på noget.', 'Tell us about a time you had to stand your ground.', [
          ['Hvad skete der?', 'What happened?'],
          ['Hvem var uenig med dig?', 'Who disagreed with you?'],
          ['Hvordan endte det?', 'How did it end?'],
        ]),
        ask('decision', 'Hvilken beslutning er du gladest for, at du tog?', 'Which decision are you most glad you made?', [
          ['Hvor gammel var du?', 'How old were you?'],
          ['Hvad kunne du have valgt i stedet?', 'What could you have chosen instead?'],
          ['Hvem hjalp dig?', 'Who helped you?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'legacy-learned',
      title: { da: 'Det, livet har lært mig', en: 'What life has taught me' },
      questions: [
        ask('hard-way', 'Hvornår lærte du noget på den hårde måde?', 'When did you learn something the hard way?', [
          ['Hvad skete der?', 'What happened?'],
          ['Hvad gjorde du bagefter?', 'What did you do afterwards?'],
          ['Hvad ville du gøre i dag?', 'What would you do today?'],
        ]),
        ask('hardest', 'Hvad gjorde du, da livet var sværest?', 'What did you do when life was at its hardest?', [
          ['Hvem var der for dig?', 'Who was there for you?'],
          ['Hvad hjalp?', 'What helped?'],
          ['Hvornår vendte det?', 'When did it turn?'],
        ]),
        ask('advice', 'Hvilket råd har du fået, som viste sig at holde?', 'Which piece of advice turned out to be true?', [
          ['Hvem gav dig det?', 'Who gave it to you?'],
          ['Hvornår fik du brug for det?', 'When did you need it?'],
          ['Hvordan vil du give det videre?', 'How would you pass it on?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'legacy-family',
      title: { da: 'Familiens historier', en: "The family's stories" },
      questions: [
        ask('told-again', 'Hvilken historie om familien bliver fortalt igen og igen?', 'Which story about the family gets told again and again?', [
          ['Hvem fortæller den bedst?', 'Who tells it best?'],
          ['Hvem er med i den?', 'Who is in it?'],
          ['Hvorfor bliver den ved med at blive fortalt?', 'Why does it keep being told?'],
        ]),
        ask('tradition', 'Hvilken tradition håber du, lever videre?', 'Which tradition do you hope lives on?', [
          ['Hvornår startede den?', 'When did it start?'],
          ['Hvordan foregår den?', 'How does it go?'],
          ['Hvad betyder den for dig?', 'What does it mean to you?'],
        ]),
        ask('before-you', 'Hvad ved du om dem, der kom før dig?', 'What do you know about those who came before you?', [
          ['Hvad hed dine bedsteforældre?', 'What were your grandparents called?'],
          ['Hvor kom de fra?', 'Where did they come from?'],
          ['Hvad fortalte de om deres liv?', 'What did they tell about their lives?'],
        ]),
      ],
      prompts: [],
    },
    {
      key: 'legacy-wishes',
      title: { da: 'Mine ønsker for dig', en: 'My wishes for you' },
      questions: [
        ask('remember', 'Hvad håber du, de husker om dig?', 'What do you hope they remember about you?', [
          ['En vane?', 'A habit?'],
          ['Noget, du altid siger?', 'Something you always say?'],
          ['En dag, I havde sammen?', 'A day you had together?'],
        ]),
        ask('wish', 'Hvad ønsker du for deres liv?', 'What do you wish for their lives?', [
          ['Hvad skal de turde?', 'What should they dare to do?'],
          ['Hvad skal de passe på?', 'What should they take care of?'],
          ['Hvem skal de holde fast i?', 'Who should they hold on to?'],
        ]),
        ask('last-words', 'Hvad vil du sige til dem til sidst i bogen?', 'What do you want to say to them at the end of the book?', [
          ['Hvad skal de vide?', 'What should they know?'],
          ['Hvad er du stolt af ved dem?', 'What are you proud of in them?'],
          ['Hvordan vil du hilse dem?', 'How do you want to greet them?'],
        ]),
      ],
      prompts: [],
    },
  ],
};
