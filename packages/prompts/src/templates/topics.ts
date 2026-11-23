import type { TemplateTopic } from '../types';

// Emnekataloget, som "Ét kapitel af livet" og "Livshistorie" vælger fra (fra
// version 2). Hvert emne har tre hovedspørgsmål, der stilles i rækkefølge og
// fylder interviewets tre trin. De dækker hver sin side af emnet, og hvert
// spørgsmål siger selv, hvilken tid det handler om, så intet spørgsmål
// henviser til et tidligere svar. Spørgsmål 1 har flere formuleringer; api'en
// vælger mellem dem og lærer af svarene, og brugeren kan bytte til en anden
// (docs/BOOK_PIPELINE.md). Spørgsmål 2 og 3 har indtil videre én formulering
// hver. Hver formulering har sine egne ledetråde, så de skifter med spørgsmålet.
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
    questions: [
      [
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
      [
        {
          key: 'family-tells',
          text: {
            da: 'Hvilken historie fortæller din familie altid om dig?',
            en: 'Which story does your family always tell about you?',
          },
          prompts: [
            { da: 'Hvem fortæller den oftest?', en: 'Who tells it most often?' },
            { da: 'Hvor gammel var du dengang?', en: 'How old were you then?' },
            { da: 'Hvor foregår den?', en: 'Where does it take place?' },
          ],
        },
      ],
      [
        {
          key: 'makes-laugh',
          text: {
            da: 'Hvilken historie fra dit liv får altid folk til at grine?',
            en: 'Which story from your life always makes people laugh?',
          },
          prompts: [
            { da: 'Hvor er vi, og cirka hvilket år er det?', en: 'Where are we, and roughly what year is it?' },
            { da: 'Hvem er med i historien?', en: 'Who is in the story?' },
            { da: 'Hvem griner mest af den?', en: 'Who laughs at it the most?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'childhood',
    group: 'youth',
    title: { da: 'Da du var barn', en: 'When you were a child' },
    questions: [
      [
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
      [
        {
          key: 'ordinary-day',
          text: {
            da: 'Hvordan så en almindelig dag ud hjemme, da du var barn?',
            en: 'What was an ordinary day at home like when you were a child?',
          },
          prompts: [
            { da: 'Hvem var hjemme, når du kom fra skole?', en: 'Who was home when you got back from school?' },
            { da: 'Hvad spiste I typisk til aftensmad?', en: 'What did you usually have for dinner?' },
            { da: 'Hvilke pligter havde du?', en: 'What chores did you have?' },
          ],
        },
      ],
      [
        {
          key: 'remember-well',
          text: {
            da: 'Er der en gang fra din barndom, du husker særligt godt?',
            en: 'Is there a time from your childhood you remember especially well?',
          },
          prompts: [
            { da: 'Hvor gammel var du cirka?', en: 'Roughly how old were you?' },
            { da: 'Hvor var du?', en: 'Where were you?' },
            { da: 'Hvem var med?', en: 'Who was there?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'home',
    group: 'youth',
    title: { da: 'Der, hvor du voksede op', en: 'Where you grew up' },
    questions: [
      [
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
      [
        {
          key: 'neighbourhood',
          text: {
            da: 'Hvem boede i nabolaget, der hvor du voksede op?',
            en: 'Who lived in the neighbourhood where you grew up?',
          },
          prompts: [
            { da: 'Hvem kendte alle?', en: 'Who knew everyone?' },
            { da: 'Hvor mødtes man?', en: 'Where did people meet?' },
            { da: 'Hvilke børn legede du med på vejen?', en: 'Which children did you play with on your street?' },
          ],
        },
      ],
      [
        {
          key: 'celebrations',
          text: {
            da: 'Hvordan fejrede I fødselsdage og andre fester i dit barndomshjem?',
            en: 'How did you celebrate birthdays and other occasions in your childhood home?',
          },
          prompts: [
            { da: 'Hvem kom med?', en: 'Who came?' },
            { da: 'Hvad fik I at spise?', en: 'What did you eat?' },
            { da: 'Hvilken fest husker du bedst?', en: 'Which party do you remember best?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'school',
    group: 'youth',
    title: { da: 'Dine skoleår', en: 'Your school years' },
    questions: [
      [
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
      [
        {
          key: 'school-day',
          text: {
            da: 'Hvordan så en almindelig skoledag ud for dig?',
            en: 'What was an ordinary school day like for you?',
          },
          prompts: [
            { da: 'Hvordan kom du i skole?', en: 'How did you get to school?' },
            { da: 'Hvilket fag kunne du bedst lide?', en: 'Which subject did you like best?' },
            { da: 'Hvad lavede du efter skole?', en: 'What did you do after school?' },
          ],
        },
      ],
      [
        {
          key: 'school-episode',
          text: {
            da: 'Er der noget fra skoletiden, du tit tænker tilbage på?',
            en: 'Is there something from your school days you often think back on?',
          },
          prompts: [
            { da: 'Hvilken klasse gik du i?', en: 'What year were you in?' },
            { da: 'Hvem var med?', en: 'Who was there?' },
            { da: 'Hvor skete det?', en: 'Where did it happen?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'teens',
    group: 'youth',
    title: { da: 'Da du var teenager', en: 'When you were a teenager' },
    questions: [
      [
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
      [
        {
          key: 'weekends',
          text: {
            da: 'Hvad lavede du i weekenderne, da du var teenager?',
            en: 'What did you do at weekends when you were a teenager?',
          },
          prompts: [
            { da: 'Hvem var du sammen med?', en: 'Who were you with?' },
            { da: 'Hvor tog I hen?', en: 'Where did you go?' },
            { da: 'Hvornår skulle du være hjemme?', en: 'What time did you have to be home?' },
          ],
        },
      ],
      [
        {
          key: 'summer',
          text: {
            da: 'Er der en sommer fra dine teenageår, du husker særligt godt?',
            en: 'Is there a summer from your teenage years you remember especially well?',
          },
          prompts: [
            { da: 'Hvor gammel var du?', en: 'How old were you?' },
            { da: 'Hvor var du?', en: 'Where were you?' },
            { da: 'Hvem var du sammen med?', en: 'Who were you with?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'leaving-home',
    group: 'adult',
    title: { da: 'Da du flyttede hjemmefra', en: 'When you left home' },
    questions: [
      [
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
      [
        {
          key: 'first-year',
          text: {
            da: 'Hvordan så en almindelig dag ud, det første år du boede for dig selv?',
            en: 'What was an ordinary day like in your first year living on your own?',
          },
          prompts: [
            { da: 'Hvad lavede du om dagen?', en: 'What did you do during the day?' },
            { da: 'Hvad lavede du tit til aftensmad?', en: 'What did you often make for dinner?' },
            { da: 'Hvem kom forbi?', en: 'Who came by?' },
          ],
        },
      ],
      [
        {
          key: 'new-people',
          text: {
            da: 'Hvem lærte du at kende, da du lige var flyttet hjemmefra?',
            en: 'Who did you get to know when you had just left home?',
          },
          prompts: [
            { da: 'Hvor mødte I hinanden?', en: 'Where did you meet?' },
            { da: 'Hvad lavede I sammen?', en: 'What did you do together?' },
            { da: 'Ser du dem stadig?', en: 'Do you still see them?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'love',
    group: 'adult',
    title: { da: 'Dem, du har elsket', en: 'The people you have loved' },
    questions: [
      [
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
      [
        {
          key: 'together',
          text: {
            da: 'Hvad har du og den, du har elsket højest, holdt af at lave sammen?',
            en: 'What have you and the person you have loved most enjoyed doing together?',
          },
          prompts: [
            { da: 'Hvor tog I tit hen?', en: 'Where did you often go?' },
            { da: 'Hvordan så en almindelig søndag ud?', en: 'What was an ordinary Sunday like?' },
            { da: 'Hvem var I mest sammen med?', en: 'Who did you spend the most time with?' },
          ],
        },
      ],
      [
        {
          key: 'trip',
          text: {
            da: 'Er der en tur med en, du har elsket, som du husker særligt godt?',
            en: 'Is there a trip with someone you have loved that you remember especially well?',
          },
          prompts: [
            { da: 'Hvor tog I hen?', en: 'Where did you go?' },
            { da: 'Cirka hvilket år var det?', en: 'Roughly what year was it?' },
            { da: 'Hvad lavede I der?', en: 'What did you do there?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'work',
    group: 'adult',
    title: { da: 'Det, du har arbejdet med', en: 'The work you have done' },
    // Nutid til dem, der står midt i det, datid til de ældste.
    questions: [
      [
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
      [
        {
          key: 'colleagues',
          text: {
            da: 'Hvem har du arbejdet sammen med, som du husker særligt godt?',
            en: 'Who have you worked with that you remember especially well?',
          },
          prompts: [
            { da: 'Hvor arbejdede I sammen?', en: 'Where did you work together?' },
            { da: 'Hvad lavede I sammen?', en: 'What did you do together?' },
            { da: 'Hvad sagde eller gjorde de typisk?', en: 'What did they usually say or do?' },
          ],
        },
      ],
      [
        {
          key: 'workplace',
          text: {
            da: 'Hvilken arbejdsplads har du været gladest for at være på?',
            en: 'Which workplace have you liked being at the most?',
          },
          prompts: [
            { da: 'Hvor lå den, og cirka hvornår var det?', en: 'Where was it, and roughly when was it?' },
            { da: 'Hvordan så der ud?', en: 'What was it like there?' },
            { da: 'Hvad lavede I i pauserne?', en: 'What did you do on breaks?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'parenthood',
    group: 'adult',
    title: { da: 'Da du blev forælder', en: 'When you became a parent' },
    stages: ['middle', 'senior'],
    questions: [
      [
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
      [
        {
          key: 'small-children',
          text: {
            da: 'Hvordan så en almindelig dag ud, da dine børn var små?',
            en: 'What was an ordinary day like when your children were small?',
          },
          prompts: [
            { da: 'Hvem stod op først?', en: 'Who got up first?' },
            { da: 'Hvem passede børnene om dagen?', en: 'Who looked after the children during the day?' },
            { da: 'Hvad lavede I sammen i weekenden?', en: 'What did you do together at weekends?' },
          ],
        },
      ],
      [
        {
          key: 'family-trip',
          text: {
            da: 'Er der en ferie med dine børn, du husker særligt godt?',
            en: 'Is there a holiday with your children you remember especially well?',
          },
          prompts: [
            { da: 'Hvor tog I hen?', en: 'Where did you go?' },
            { da: 'Hvor gamle var børnene?', en: 'How old were the children?' },
            { da: 'Hvem var med?', en: 'Who came along?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'people',
    group: 'life',
    title: { da: 'Dem, der har betydet mest', en: 'The people who mattered most' },
    questions: [
      [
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
      [
        {
          key: 'grown-up',
          text: {
            da: 'Hvilken voksen betød noget særligt for dig, da du var barn?',
            en: 'Which grown-up meant something special to you when you were a child?',
          },
          prompts: [
            { da: 'Hvordan kendte du dem?', en: 'How did you know them?' },
            { da: 'Hvad lavede I sammen?', en: 'What did you do together?' },
            { da: 'Hvad sagde de typisk?', en: 'What did they usually say?' },
          ],
        },
      ],
      [
        {
          key: 'oldest-friend',
          text: {
            da: 'Hvem er den ven, du har kendt længst?',
            en: 'Who is the friend you have known the longest?',
          },
          prompts: [
            { da: 'Hvor og hvornår mødte I hinanden?', en: 'Where and when did you meet?' },
            { da: 'Hvad lavede I sammen dengang?', en: 'What did you do together back then?' },
            { da: 'Hvad kan I altid grine af?', en: 'What can you always laugh about together?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'the-day',
    group: 'life',
    title: { da: 'En dag, du aldrig glemmer', en: 'A day you never forget' },
    questions: [
      [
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
      [
        {
          key: 'celebration',
          text: {
            da: 'Hvilken fest i dit liv husker du bedst?',
            en: 'Which celebration in your life do you remember best?',
          },
          prompts: [
            { da: 'Hvad blev der fejret?', en: 'What was being celebrated?' },
            { da: 'Hvor var festen?', en: 'Where was it?' },
            { da: 'Hvem var der?', en: 'Who was there?' },
          ],
        },
      ],
      [
        {
          key: 'ordinary-day',
          text: {
            da: 'Er der en helt almindelig dag, der af en eller anden grund har sat sig fast?',
            en: 'Is there a completely ordinary day that has stuck with you for some reason?',
          },
          prompts: [
            { da: 'Cirka hvornår var det?', en: 'Roughly when was it?' },
            { da: 'Hvor var du?', en: 'Where were you?' },
            { da: 'Hvem var du sammen med?', en: 'Who were you with?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'turning-point',
    group: 'life',
    title: { da: 'Da dit liv tog en ny retning', en: 'When your life took a new turn' },
    questions: [
      [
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
      [
        {
          key: 'move',
          text: {
            da: 'Hvornår flyttede du et sted hen, der ændrede dit liv?',
            en: 'When did you move somewhere that changed your life?',
          },
          prompts: [
            { da: 'Hvor flyttede du fra og til?', en: 'Where did you move from and to?' },
            { da: 'Hvor gammel var du?', en: 'How old were you?' },
            { da: 'Hvem flyttede med?', en: 'Who moved with you?' },
          ],
        },
      ],
      [
        {
          key: 'chance',
          text: {
            da: 'Er der et tilfælde, der har fået stor betydning for dit liv?',
            en: 'Is there a chance event that came to matter a lot in your life?',
          },
          prompts: [
            { da: 'Hvor gammel var du?', en: 'How old were you?' },
            { da: 'Hvor var du?', en: 'Where were you?' },
            { da: 'Hvad førte det med sig?', en: 'What did it lead to?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'proud',
    group: 'life',
    title: { da: 'Det, du er stolt af', en: 'What you are proud of' },
    questions: [
      [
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
      [
        {
          key: 'made',
          text: {
            da: 'Hvad har du lavet eller bygget, som du er stolt af?',
            en: 'What have you made or built that you are proud of?',
          },
          prompts: [
            { da: 'Hvornår lavede du det?', en: 'When did you make it?' },
            { da: 'Hvem hjalp dig?', en: 'Who helped you?' },
            { da: 'Hvor er det i dag?', en: 'Where is it today?' },
          ],
        },
      ],
      [
        {
          key: 'proud-of-others',
          text: {
            da: 'Hvem i dit liv er du stolt af, og hvorfor?',
            en: 'Who in your life are you proud of, and why?',
          },
          prompts: [
            { da: 'Hvordan kender du dem?', en: 'How do you know them?' },
            { da: 'Hvornår gik det op for dig?', en: 'When did you realise it?' },
            { da: 'Har du sagt det til dem?', en: 'Have you told them?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
  {
    key: 'today',
    group: 'life',
    title: { da: 'Det, du ved i dag', en: 'What you know today' },
    questions: [
      [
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
      [
        {
          key: 'good-day',
          text: {
            da: 'Hvordan ser en god dag ud for dig i dag?',
            en: 'What does a good day look like for you today?',
          },
          prompts: [
            { da: 'Hvem er du sammen med?', en: 'Who are you with?' },
            { da: 'Hvor er du?', en: 'Where are you?' },
            { da: 'Hvad gør du altid, når du kan?', en: 'What do you always do when you can?' },
          ],
        },
      ],
      [
        {
          key: 'looking-forward',
          text: {
            da: 'Hvad glæder du dig til i de kommende år?',
            en: 'What are you looking forward to in the years ahead?',
          },
          prompts: [
            { da: 'Hvem skal være med?', en: 'Who will be part of it?' },
            { da: 'Hvor skal det foregå?', en: 'Where will it happen?' },
            { da: 'Hvad har du altid gerne villet prøve?', en: 'What have you always wanted to try?' },
          ],
        },
      ],
    ],
    prompts: [],
  },
];
