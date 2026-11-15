import type { TemplateTopic } from '../types';

// Emnekataloget, som "Ét kapitel af livet" og "Livshistorie" vælger fra (fra
// version 2). Hvert emne har et hovedspørgsmål, der selv siger, hvilken tid
// det handler om, så intet spørgsmål henviser til et tidligere svar. Har et
// spørgsmål flere formuleringer, vælger api'en mellem dem og lærer af svarene,
// og brugeren kan bytte til en anden (docs/BOOK_PIPELINE.md). Hver formulering
// har sine egne ledetråde, så de skifter med spørgsmålet.
//
// Alle formuleringer af et hovedspørgsmål skal kunne besvares med samme slags
// svar og passe under emnets titel, for kapitlet bygges ud fra emnet. Kun
// ordene og vinklen må skifte. Ledetrådene må skifte frit. En formulering, der
// fjernes, får en ny nøgle i stedet for at få sin tekst skiftet ud, så det, der
// er lært om den gamle, ikke tæller med for den nye. Rækkefølgen er
// bogens rækkefølge. Nøglerne ændres ikke, for svar og valg gemmes under dem.
export const topicCatalog: TemplateTopic[] = [
  {
    key: 'core',
    group: 'life',
    title: { da: 'Den historie, du altid fortæller', en: 'The story you always tell' },
    // Dem om generationer og børnebørn vises kun til de ældste.
    question: [
      {
        key: 'generations',
        stages: ['senior'],
        text: {
          da: 'Hvilken af dine historier har du fortalt til flere generationer i familien?',
          en: 'Which of your stories have you told to several generations of your family?',
        },
        prompts: [
          { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
          { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
          { da: 'Hvem fortalte du den til første gang?', en: 'Who did you first tell it to?' },
        ],
      },
      {
        key: 'asked-again',
        stages: ['senior'],
        text: {
          da: 'Hvad er det, dine børn eller børnebørn altid beder dig fortælle igen?',
          en: 'What do your children or grandchildren always ask you to tell again?',
        },
        prompts: [
          { da: 'Hvornår fortalte du den første gang?', en: 'When did you first tell it?' },
          { da: 'Hvad er det, de griner af eller spørger ind til?', en: 'What do they laugh at or ask about?' },
          { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
        ],
      },
      {
        key: 'told-most',
        text: {
          da: 'Hvilken historie har du fortalt flest gange i dit liv?',
          en: 'Which story have you told the most times in your life?',
        },
        prompts: [
          { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
          { da: 'Hvor gammel er du på det tidspunkt?', en: 'How old are you at that time?' },
          { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
        ],
      },
      {
        key: 'always-end-up',
        text: {
          da: 'Hvilken historie fra dit liv ender du altid med at fortælle?',
          en: 'Which story from your life do you always end up telling?',
        },
        prompts: [
          { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
          { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
          { da: 'Hvornår plejer du at fortælle den?', en: 'When do you usually tell it?' },
        ],
      },
      {
        key: 'everyone-knows',
        text: {
          da: 'Hvilken historie kender alle omkring dig, fordi du har fortalt den?',
          en: 'Which story does everyone around you know because you have told it?',
        },
        prompts: [
          { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
          { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
          { da: 'Hvorfor bliver du ved med at fortælle den?', en: 'Why do you keep telling it?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvem passede på dig?', en: 'Who looked after you?' },
          { da: 'Hvor var du helst?', en: 'Where did you most like to be?' },
          { da: 'Er der en lyd eller lugt, der straks får dig tilbage?', en: 'Is there a sound or smell that takes you straight back?' },
        ],
      },
      {
        key: 'played',
        text: {
          da: 'Hvad legede du helst, da du var barn?',
          en: 'What did you most like to play as a child?',
        },
        prompts: [
          { da: 'Hvem legede du med?', en: 'Who did you play with?' },
          { da: 'Hvor legede I?', en: 'Where did you play?' },
          { da: 'Hvilket legetøj husker du?', en: 'Which toys do you remember?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvem boede der?', en: 'Who lived there?' },
          { da: 'Hvordan var der omkring huset?', en: 'What was it like around the house?' },
          { da: 'Hvem kom på besøg?', en: 'Who came to visit?' },
        ],
      },
      {
        key: 'room',
        text: {
          da: 'Hvilket rum i dit barndomshjem kan du stadig gå rundt i for dig?',
          en: 'Which room in your childhood home can you still walk around in your mind?',
        },
        prompts: [
          { da: 'Hvad stod der i rummet?', en: 'What was in the room?' },
          { da: 'Hvem var der tit?', en: 'Who was often there?' },
          { da: 'Hvad skete der typisk derinde?', en: 'What usually happened in there?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvem sad du ved siden af?', en: 'Who did you sit next to?' },
          { da: 'Hvad lavede I i frikvartererne?', en: 'What did you do at break time?' },
          { da: 'Hvad var du god til?', en: 'What were you good at?' },
        ],
      },
      {
        key: 'teacher',
        text: {
          da: 'Hvilken lærer husker du stadig, og hvorfor?',
          en: 'Which teacher do you still remember, and why?',
        },
        prompts: [
          { da: 'Hvad underviste læreren i?', en: 'What did the teacher teach?' },
          { da: 'Hvordan var læreren over for dig?', en: 'How did the teacher treat you?' },
          { da: 'Er der noget, læreren sagde, du stadig husker?', en: 'Is there something the teacher said that you still remember?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvilken musik hørte du?', en: 'What music did you listen to?' },
          { da: 'Hvem var du mest sammen med?', en: 'Who did you spend the most time with?' },
          { da: 'Hvad drømte du om at blive?', en: 'What did you dream of becoming?' },
        ],
      },
      {
        key: 'friends',
        text: {
          da: 'Hvem var dine bedste venner som teenager, og hvad lavede I?',
          en: 'Who were your best friends as a teenager, and what did you do together?',
        },
        prompts: [
          { da: 'Hvordan mødte I hinanden?', en: 'How did you meet?' },
          { da: 'Hvor hang I ud?', en: 'Where did you hang out?' },
          { da: 'Ser du dem stadig?', en: 'Do you still see them?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvor gammel var du, og hvor flyttede du hen?', en: 'How old were you, and where did you move?' },
          { da: 'Hvorfor flyttede du?', en: 'Why did you move?' },
          { da: 'Hvad savnede du hjemmefra?', en: 'What did you miss from home?' },
        ],
      },
      {
        key: 'first-place',
        text: {
          da: 'Hvordan så dit første sted ud, da du flyttede hjemmefra?',
          en: 'What was your first place like when you left home?',
        },
        prompts: [
          { da: 'Hvor lå det, og hvad kostede det?', en: 'Where was it, and what did it cost?' },
          { da: 'Hvad var det første, du købte selv?', en: 'What was the first thing you bought yourself?' },
          { da: 'Boede du alene eller med nogen?', en: 'Did you live alone or with someone?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvor var I?', en: 'Where were you?' },
          { da: 'Hvad lagde du først mærke til?', en: 'What did you notice first?' },
          { da: 'Hvornår vidste du det?', en: 'When did you know?' },
        ],
      },
      {
        key: 'first',
        text: {
          da: 'Hvem var din første store forelskelse?',
          en: 'Who was your first great love?',
        },
        prompts: [
          { da: 'Hvor gammel var du?', en: 'How old were you?' },
          { da: 'Hvordan mødte I hinanden?', en: 'How did you meet?' },
          { da: 'Hvordan endte det?', en: 'How did it end?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvordan ser en almindelig arbejdsdag ud?', en: 'What does an ordinary working day look like?' },
          { da: 'Hvem har lært dig mest?', en: 'Who has taught you the most?' },
          { da: 'Hvad er du stolt af?', en: 'What are you proud of?' },
        ],
      },
      {
        key: 'work-then',
        stages: ['senior'],
        text: {
          da: 'Hvad arbejdede du med, og hvordan endte du der?',
          en: 'What did you work with, and how did you end up there?',
        },
        prompts: [
          { da: 'Hvordan så en almindelig arbejdsdag ud?', en: 'What did an ordinary working day look like?' },
          { da: 'Hvem lærte dig mest?', en: 'Who taught you the most?' },
          { da: 'Hvilken dag på arbejdet glemmer du aldrig?', en: 'Which day at work will you never forget?' },
        ],
      },
      {
        key: 'first-job',
        text: {
          da: 'Hvad var dit første arbejde, og hvad lærte det dig?',
          en: 'What was your first job, and what did it teach you?',
        },
        prompts: [
          { da: 'Hvor gammel var du?', en: 'How old were you?' },
          { da: 'Hvad tjente du, og hvad brugte du pengene på?', en: 'What did you earn, and what did you spend it on?' },
          { da: 'Hvem var din chef?', en: 'Who was your boss?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvor var du, da du fik det at vide?', en: 'Where were you when you found out?' },
          { da: 'Hvad overraskede dig mest?', en: 'What surprised you the most?' },
          { da: 'Hvad lærte det dig om dig selv?', en: 'What did it teach you about yourself?' },
        ],
      },
      {
        key: 'first-days',
        text: {
          da: 'Hvad husker du fra de første dage med dit første barn?',
          en: 'What do you remember from the first days with your first child?',
        },
        prompts: [
          { da: 'Hvor var I de første dage?', en: 'Where were you in those first days?' },
          { da: 'Hvordan var de første nætter?', en: 'What were the first nights like?' },
          { da: 'Hvem hjalp jer?', en: 'Who helped you?' },
        ],
      },
    ],
    prompts: [],
  },
  {
    key: 'people',
    group: 'life',
    title: { da: 'Dem, der har betydet mest', en: 'The people who mattered most' },
    question: [
      {
        key: 'most',
        text: { da: 'Hvem har betydet mest for dig?', en: 'Who has meant the most to you?' },
        prompts: [
          { da: 'Hvordan var de?', en: 'What were they like?' },
          { da: 'Hvad sagde de typisk?', en: 'What did they usually say?' },
          { da: 'Hvad har du lært af dem?', en: 'What have you learned from them?' },
        ],
      },
      {
        key: 'shaped',
        text: {
          da: 'Hvem har formet dig mest, og hvordan?',
          en: 'Who has shaped you the most, and how?',
        },
        prompts: [
          { da: 'Hvornår mødte du dem?', en: 'When did you meet them?' },
          { da: 'Hvad gjorde de, der ændrede noget for dig?', en: 'What did they do that changed something for you?' },
          { da: 'Kan man se det på dig i dag?', en: 'Can people see it in you today?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvad skete der helt konkret?', en: 'What happened, exactly?' },
          { da: 'Hvem var der?', en: 'Who was there?' },
          { da: 'Hvordan har den dag ændret dig?', en: 'How has that day changed you?' },
        ],
      },
      {
        key: 'happiest',
        text: {
          da: 'Hvilken dag var en af de lykkeligste i dit liv?',
          en: 'Which day was one of the happiest of your life?',
        },
        prompts: [
          { da: 'Hvad skete der?', en: 'What happened?' },
          { da: 'Hvem var du sammen med?', en: 'Who were you with?' },
          { da: 'Hvordan var vejret den dag?', en: 'What was the weather like that day?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvad skete der lige før?', en: 'What happened just before?' },
          { da: 'Hvad gjorde du dagen efter?', en: 'What did you do the day after?' },
          { da: 'Er der en ting fra den tid, du stadig har?', en: 'Is there something from that time that you still have?' },
        ],
      },
      {
        key: 'decision',
        text: {
          da: 'Hvilken beslutning har ændret mest i dit liv?',
          en: 'Which decision has changed your life the most?',
        },
        prompts: [
          { da: 'Hvor gammel var du?', en: 'How old were you?' },
          { da: 'Hvad var alternativet?', en: 'What was the alternative?' },
          { da: 'Hvordan havde dit liv set ud uden den beslutning?', en: 'What would your life have looked like without that decision?' },
        ],
      },
    ],
    prompts: [],
  },
  {
    key: 'proud',
    group: 'life',
    title: { da: 'Det, du er stolt af', en: 'What you are proud of' },
    question: [
      {
        key: 'most-proud',
        text: {
          da: 'Hvad er du mest stolt af i dit liv?',
          en: 'What are you most proud of in your life?',
        },
        prompts: [
          { da: 'Hvornår gik det op for dig, at du var stolt af det?', en: 'When did you realise you were proud of it?' },
          { da: 'Hvem har betydet noget for, at det lykkedes?', en: 'Who helped make it happen?' },
          { da: 'Hvad kostede det dig?', en: 'What did it cost you?' },
        ],
      },
      {
        key: 'proud-moment',
        text: {
          da: 'Hvornår har du været rigtig stolt af dig selv?',
          en: 'When have you been truly proud of yourself?',
        },
        prompts: [
          { da: 'Hvad skete der helt konkret?', en: 'What happened, exactly?' },
          { da: 'Hvem fortalte du det til først?', en: 'Who did you tell first?' },
          { da: 'Hvordan føltes det i kroppen?', en: 'How did it feel?' },
        ],
      },
    ],
    prompts: [],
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
        prompts: [
          { da: 'Hvem lærte dig det?', en: 'Who taught you that?' },
          { da: 'Hvornår gik det op for dig?', en: 'When did it dawn on you?' },
          { da: 'Hvad håber du, dem der læser det her, tager med?', en: 'What do you hope the people reading this take with them?' },
        ],
      },
      {
        key: 'self-young',
        stages: ['middle', 'senior'],
        text: {
          da: 'Hvad ved du i dag, som du gerne ville have vidst som ung?',
          en: 'What do you know today that you wish you had known when you were young?',
        },
        prompts: [
          { da: 'Hvem lærte dig det?', en: 'Who taught you that?' },
          { da: 'Hvornår gik det op for dig?', en: 'When did it dawn on you?' },
          { da: 'Hvad håber du, dem der læser det her, tager med?', en: 'What do you hope the people reading this take with them?' },
        ],
      },
      {
        key: 'pass-on',
        text: {
          da: 'Hvad har livet lært dig, som du gerne vil give videre?',
          en: 'What has life taught you that you would like to pass on?',
        },
        prompts: [
          { da: 'Hvornår lærte du det?', en: 'When did you learn it?' },
          { da: 'Hvem lærte dig det?', en: 'Who taught you?' },
          { da: 'Hvad håber du, dem der læser det her, tager med?', en: 'What do you hope the people reading this take with them?' },
        ],
      },
    ],
    prompts: [],
  },
];
