import type { TemplateTopic } from '../types';
import { topicCatalog } from './topics';

// Det brede emnekatalog ("Hele mit liv" fra version 4), den hjælpende måde at
// fortælle på. Samme emner som kataloget, men hvert emne har tre trin, og
// hvert trin har et underemne og et spørgsmål (docs/STORY_FLOW.md, "Brede
// emner"):
//
// - Underemnet er trinnets korte navn ("Dine allerførste år"). Det står over
//   spørgsmålet i interviewet.
// - Spørgsmålet ("Hvad husker du fra dine allerførste år?") er overskriften,
//   det, fortælleren svarer på, og det, AI'en ser over svaret.
// - Tre korte hjælpespørgsmål ("Hvad er dit første minde?") står under
//   spørgsmålet som mærkater. Stikord hører til det åbne katalog
//   (topics-open.ts), "Fortæl frit", der har ét spørgsmål og 6-9 stikord.
//
// I motoren er et trin et hovedspørgsmål med én formulering (`questions`), så
// svar, trin og AI'ens uddybende spørgsmål virker som i kataloget. Nøgle,
// titel, gruppe og livsfaser kommer fra kataloget, så svar og valg hører til
// det samme emne i alle tre kataloger. Trinene har ikke bankens
// reservespørgsmål. Teksterne passer til alle aldre.
type Text = [da: string, en: string];
type Step = [key: string, subtopic: Text, question: Text, help: [Text, Text, Text]];

function broad(key: string, steps: [Step, Step, Step]): TemplateTopic {
  const topic = topicCatalog.find((item) => item.key === key);
  if (!topic) throw new Error(`Unknown catalog topic: ${key}`);
  const text = ([da, en]: Text) => ({ da, en });
  return {
    ...topic,
    ideas: true,
    questions: steps.map(([stepKey, subtopic, question, help]) => [
      { key: stepKey, subtopic: text(subtopic), text: text(question), prompts: help.map(text) },
    ]),
    prompts: [],
  };
}

export const broadTopicCatalog: TemplateTopic[] = [
  broad('core', [
    [
      'always-tell',
      ['Historien, du altid fortæller', 'The story you always tell'],
      [
        'Hvilken historie fra dit liv ender du altid med at fortælle?',
        'Which story from your life do you always end up telling?',
      ],
      [
        ['Hvor og hvornår var det?', 'Where and when was it?'],
        ['Hvem var med?', 'Who was there?'],
        ['Hvordan endte det?', 'How did it end?'],
      ],
    ],
    [
      'family-story',
      ['En historie, familien fortæller', 'A story your family tells'],
      [
        'Hvilken historie fortæller din familie altid om dig?',
        'Which story does your family always tell about you?',
      ],
      [
        ['Hvem plejer at fortælle den?', 'Who usually tells it?'],
        ['Hvad skete der?', 'What happened?'],
        ['Passer den?', 'Is it true?'],
      ],
    ],
    [
      'funny-story',
      ['En historie, folk griner af', 'A story people laugh at'],
      [
        'Hvilken historie fra dit liv får altid folk til at grine?',
        'Which story from your life always makes people laugh?',
      ],
      [
        ['Hvad gik galt?', 'What went wrong?'],
        ['Hvem var med?', 'Who was there?'],
        ['Hvad siger I om det i dag?', 'What do you all say about it today?'],
      ],
    ],
  ]),
  broad('childhood', [
    [
      'first-years',
      ['Dine allerførste år', 'Your very first years'],
      [
        'Hvad husker du fra dine allerførste år?',
        'What do you remember from your very first years?',
      ],
      [
        ['Hvad er dit første minde?', 'What is your first memory?'],
        ['Hvor boede I?', 'Where did you live?'],
        ['Hvordan var dine forældre?', 'What were your parents like?'],
      ],
    ],
    [
      'school-start',
      ['Da du begyndte i skole', 'When you started school'],
      ['Hvordan var det at begynde i skole?', 'What was it like to start school?'],
      [
        ['Hvordan var din første skoledag?', 'What was your first day at school like?'],
        ['Hvem var dine lærere og kammerater?', 'Who were your teachers and classmates?'],
        ['Hvordan kom du til og fra skole?', 'How did you get to and from school?'],
      ],
    ],
    [
      'last-years',
      ['Dine sidste år som barn', 'Your last years as a child'],
      [
        'Hvad fyldte mest i dine sidste år som barn?',
        'What mattered most in your last years as a child?',
      ],
      [
        ['Hvad lavede du i din fritid?', 'What did you do in your spare time?'],
        ['Hvem var dine venner?', 'Who were your friends?'],
        ['Hvad ændrede sig for dig?', 'What changed for you?'],
      ],
    ],
  ]),
  broad('home', [
    [
      'the-home',
      ['Hjemmet, du voksede op i', 'The home you grew up in'],
      ['Hvordan var det hjem, du voksede op i?', 'What was the home you grew up in like?'],
      [
        ['Hvordan så huset eller lejligheden ud?', 'What did the house or flat look like?'],
        ['Hvordan var dit værelse?', 'What was your room like?'],
        ['Hvilke lyde og lugte husker du?', 'Which sounds and smells do you remember?'],
      ],
    ],
    [
      'around-home',
      ['Stedet omkring jeres hjem', 'The place around your home'],
      ['Hvordan var stedet omkring jeres hjem?', 'What was the place around your home like?'],
      [
        ['Hvad var der lige udenfor?', 'What was just outside?'],
        ['Hvem var naboerne?', 'Who were the neighbours?'],
        ['Hvordan var byen eller egnen?', 'What was the town or the area like?'],
      ],
    ],
    [
      'life-at-home',
      ['Livet derhjemme', 'Life at home'],
      ['Hvordan var livet derhjemme?', 'What was life at home like?'],
      [
        ['Hvordan var en almindelig dag?', 'What was an ordinary day like?'],
        [
          'Hvordan fejrede I fødselsdage og fester?',
          'How did you celebrate birthdays and parties?',
        ],
        ['Hvem kom på besøg?', 'Who came to visit?'],
      ],
    ],
  ]),
  broad('school', [
    [
      'school-teachers',
      ['Skolen og lærerne', 'The school and the teachers'],
      ['Hvordan var din skole og dine lærere?', 'What were your school and your teachers like?'],
      [
        ['Hvordan var skolen og vejen derhen?', 'What were the school and the way there like?'],
        ['Hvilken lærer husker du?', 'Which teacher do you remember?'],
        ['Hvilke fag kunne du lide?', 'Which subjects did you like?'],
      ],
    ],
    [
      'school-days',
      ['Hverdagen i skolen', 'Everyday life at school'],
      ['Hvordan var en almindelig dag i skolen?', 'What was an ordinary day at school like?'],
      [
        ['Hvem gik du i klasse med?', 'Who was in your class?'],
        ['Hvad lavede I i frikvartererne?', 'What did you do in the breaks?'],
        ['Hvad lavede du efter skole?', 'What did you do after school?'],
      ],
    ],
    [
      'school-memories',
      ['Det, du husker bedst', 'What you remember best'],
      ['Hvad husker du bedst fra skoletiden?', 'What do you remember best from your school days?'],
      [
        ['Hvilke ture og lejrskoler husker du?', 'Which school trips and outings do you remember?'],
        ['Hvad var du god til?', 'What were you good at?'],
        ['Hvad var svært?', 'What was hard?'],
      ],
    ],
  ]),
  broad('teens', [
    [
      'cared-about',
      ['Det, du gik op i', 'What you cared about'],
      ['Hvad gik du mest op i som teenager?', 'What did you care about most as a teenager?'],
      [
        ['Hvilken musik og hvilket tøj kunne du lide?', 'What music and clothes did you like?'],
        ['Hvad drømte du om at blive?', 'What did you dream of becoming?'],
        ['Hvordan havde du det med dine forældre?', 'How did you get on with your parents?'],
      ],
    ],
    [
      'friends-free-time',
      ['Venner og fritid', 'Friends and free time'],
      ['Hvem var dine venner, og hvad lavede I?', 'Who were your friends, and what did you do?'],
      [
        ['Hvem var dine venner?', 'Who were your friends?'],
        ['Hvad lavede I i weekenderne?', 'What did you do at the weekends?'],
        ['Havde du et fritidsjob?', 'Did you have an after-school job?'],
      ],
    ],
    [
      'teen-memories',
      ['Det, du husker bedst', 'What you remember best'],
      [
        'Hvad husker du bedst fra dine teenageår?',
        'What do you remember best from your teenage years?',
      ],
      [
        ['Er der en sommer, du husker særligt?', 'Is there a summer you remember especially?'],
        ['Hvem var din første kæreste?', 'Who was your first sweetheart?'],
        ['Hvad prøvede du for første gang?', 'What did you try for the first time?'],
      ],
    ],
  ]),
  broad('leaving-home', [
    [
      'moved-out',
      ['Da du flyttede', 'When you moved out'],
      ['Hvordan var det at flytte hjemmefra?', 'What was it like to leave home?'],
      [
        ['Hvornår og hvorfor flyttede du?', 'When and why did you move?'],
        ['Hvor boede du først?', 'Where did you live first?'],
        ['Hvad var det første, du købte selv?', 'What was the first thing you bought yourself?'],
      ],
    ],
    [
      'first-time-alone',
      ['Din første tid alene', 'Your first time on your own'],
      ['Hvordan var din første tid for dig selv?', 'What was your first time on your own like?'],
      [
        ['Hvordan var hverdagen det første år?', 'What was everyday life like that first year?'],
        ['Hvad læste eller arbejdede du med?', 'What did you study or work with?'],
        ['Hvad savnede du hjemmefra?', 'What did you miss from home?'],
      ],
    ],
    [
      'new-people-then',
      ['Nye mennesker', 'New people'],
      ['Hvem lærte du at kende dengang?', 'Who did you get to know back then?'],
      [
        ['Hvem blev dine nye venner?', 'Who became your new friends?'],
        ['Hvem boede du sammen med?', 'Who did you live with?'],
        ['Hvem kender du stadig?', 'Who do you still know?'],
      ],
    ],
  ]),
  broad('love', [
    [
      'falling-in-love',
      ['Da du blev forelsket', 'When you fell in love'],
      ['Hvordan var det, da du blev forelsket?', 'What was it like when you fell in love?'],
      [
        ['Hvem var din første forelskelse?', 'Who was your first crush?'],
        ['Hvordan mødte I hinanden?', 'How did you meet?'],
        ['Hvordan var den første tid sammen?', 'What was your first time together like?'],
      ],
    ],
    [
      'life-together',
      ['Jeres liv sammen', 'Your life together'],
      ['Hvordan var jeres liv sammen?', 'What was your life together like?'],
      [
        ['Hvordan var jeres hverdag?', 'What was your everyday life like?'],
        ['Hvad holdt I mest af at lave?', 'What did you most like doing?'],
        ['Hvad var svært?', 'What was hard?'],
      ],
    ],
    [
      'experienced-together',
      ['Det, I har oplevet', 'What you have experienced'],
      ['Hvad har I oplevet sammen?', 'What have you experienced together?'],
      [
        ['Hvilke rejser og ture husker du?', 'Which trips and journeys do you remember?'],
        [
          'Hvordan var brylluppet eller en anden stor dag?',
          'What was the wedding or another big day like?',
        ],
        ['Hvilken dag ville du gerne opleve igen?', 'Which day would you like to live again?'],
      ],
    ],
  ]),
  broad('work', [
    [
      'work-began',
      ['Starten på arbejdslivet', 'The start of your working life'],
      ['Hvordan begyndte dit arbejdsliv?', 'How did your working life begin?'],
      [
        ['Hvad var dit første arbejde?', 'What was your first job?'],
        [
          'Hvilken uddannelse eller læretid fik du?',
          'What education or apprenticeship did you have?',
        ],
        ['Hvordan endte du der?', 'How did you end up there?'],
      ],
    ],
    [
      'work-people',
      ['Kolleger og chefer', 'Colleagues and bosses'],
      ['Hvem har du arbejdet sammen med?', 'Who have you worked with?'],
      [
        ['Hvilke kolleger husker du?', 'Which colleagues do you remember?'],
        ['Hvem har du lært mest af?', 'Who have you learned the most from?'],
        [
          'Hvordan ser en almindelig arbejdsdag ud?',
          'What does an ordinary working day look like?',
        ],
      ],
    ],
    [
      'work-places',
      ['Dine arbejdspladser', 'Your workplaces'],
      ['Hvilke steder har du arbejdet?', 'Where have you worked?'],
      [
        ['Hvilket sted har du været gladest for?', 'Which place have you liked best?'],
        ['Hvornår har du skiftet arbejde?', 'When have you changed jobs?'],
        ['Hvad er du stolt af?', 'What are you proud of?'],
      ],
    ],
  ]),
  broad('parenthood', [
    [
      'became-parent',
      ['Da du blev forælder', 'When you became a parent'],
      ['Hvordan var det at blive mor eller far?', 'What was it like to become a parent?'],
      [
        ['Hvordan fandt du ud af det?', 'How did you find out?'],
        ['Hvordan var dagen, barnet kom?', 'What was the day the child arrived like?'],
        ['Hvordan var de første dage og nætter?', 'What were the first days and nights like?'],
      ],
    ],
    [
      'small-children-years',
      ['Årene med små børn', 'The years with small children'],
      ['Hvordan var årene med små børn?', 'What were the years with small children like?'],
      [
        ['Hvordan var en almindelig dag?', 'What was an ordinary day like?'],
        ['Hvad lavede I sammen?', 'What did you do together?'],
        ['Hvad overraskede dig?', 'What surprised you?'],
      ],
    ],
    [
      'family-experiences',
      ['Jeres oplevelser', 'Your experiences'],
      ['Hvad har I oplevet sammen som familie?', 'What have you experienced together as a family?'],
      [
        ['Hvilke ferier og ture husker du?', 'Which holidays and trips do you remember?'],
        ['Hvordan holdt I jul og fødselsdage?', 'How did you celebrate Christmas and birthdays?'],
        ['Hvad har dine børn lært dig?', 'What have your children taught you?'],
      ],
    ],
  ]),
  broad('people', [
    [
      'meant-most',
      ['Den, der betød mest', 'The one who mattered most'],
      ['Hvem har betydet mest for dig?', 'Who has mattered most to you?'],
      [
        ['Hvordan lærte I hinanden at kende?', 'How did you get to know each other?'],
        ['Hvad lavede I sammen?', 'What did you do together?'],
        ['Hvad har du lært?', 'What have you learned?'],
      ],
    ],
    [
      'grown-ups',
      ['Voksne i din barndom', 'Grown-ups in your childhood'],
      [
        'Hvilke voksne betød noget for dig som barn?',
        'Which grown-ups mattered to you as a child?',
      ],
      [
        [
          'Hvordan var dine forældre og bedsteforældre?',
          'What were your parents and grandparents like?',
        ],
        ['Var der en lærer eller en nabo?', 'Was there a teacher or a neighbour?'],
        ['Hvad sagde eller gjorde de?', 'What did they say or do?'],
      ],
    ],
    [
      'friends-through-life',
      ['Dine venner', 'Your friends'],
      ['Hvem har været dine venner gennem livet?', 'Who have been your friends through life?'],
      [
        ['Hvem har du kendt længst?', 'Who have you known the longest?'],
        ['Hvordan mødtes I?', 'How did you meet?'],
        ['Hvem savner du?', 'Who do you miss?'],
      ],
    ],
  ]),
  broad('the-day', [
    [
      'day-never-forget',
      ['En dag, du aldrig glemmer', 'A day you never forget'],
      ['Hvilken dag i dit liv glemmer du aldrig?', 'Which day in your life will you never forget?'],
      [
        ['Hvor og hvornår var det?', 'Where and when was it?'],
        ['Hvem var med?', 'Who was there?'],
        ['Hvad skete der, fra morgen til aften?', 'What happened, from morning to evening?'],
      ],
    ],
    [
      'big-day',
      ['En stor dag', 'A big day'],
      [
        'Hvilken fest eller stor dag husker du bedst?',
        'Which party or big day do you remember best?',
      ],
      [
        ['Hvad fejrede I?', 'What were you celebrating?'],
        ['Hvem var med?', 'Who was there?'],
        ['Hvad husker du bedst?', 'What do you remember best?'],
      ],
    ],
    [
      'ordinary-day-remembered',
      ['En almindelig dag', 'An ordinary day'],
      [
        'Er der en helt almindelig dag, du stadig husker?',
        'Is there a perfectly ordinary day you still remember?',
      ],
      [
        ['Hvor var du?', 'Where were you?'],
        [
          'Hvordan var vejret, og hvad kunne du se?',
          'What was the weather like, and what could you see?',
        ],
        ['Hvorfor har den sat sig fast?', 'Why has it stayed with you?'],
      ],
    ],
  ]),
  broad('turning-point', [
    [
      'new-direction',
      ['En ny retning', 'A new direction'],
      ['Hvornår tog dit liv en ny retning?', 'When did your life take a new turn?'],
      [
        ['Hvordan så dit liv ud lige før?', 'What did your life look like just before?'],
        ['Hvad skete der, eller hvad besluttede du?', 'What happened, or what did you decide?'],
        ['Hvad blev anderledes bagefter?', 'What changed afterwards?'],
      ],
    ],
    [
      'big-change',
      ['Et stort skift', 'A big change'],
      [
        'Hvilken flytning eller hvilket skift ændrede meget for dig?',
        'Which move or change altered a lot for you?',
      ],
      [
        ['Hvorfor skete det?', 'Why did it happen?'],
        ['Hvad forlod du?', 'What did you leave behind?'],
        ['Hvad kom du til?', 'What did you come to?'],
      ],
    ],
    [
      'by-chance',
      ['Et tilfælde', 'A coincidence'],
      [
        'Hvilket tilfælde fik stor betydning for dit liv?',
        'Which coincidence came to mean a lot in your life?',
      ],
      [
        ['Hvad skete der?', 'What happened?'],
        ['Hvem var med?', 'Who was there?'],
        [
          'Hvordan havde dit liv ellers set ud?',
          'What would your life have looked like otherwise?',
        ],
      ],
    ],
  ]),
  broad('proud', [
    [
      'most-proud-of',
      ['Det, du er mest stolt af', 'What you are most proud of'],
      ['Hvad er du mest stolt af?', 'What are you most proud of?'],
      [
        ['Hvad klarede du, selvom det var svært?', 'What did you manage even though it was hard?'],
        ['Hvornår har du hjulpet nogen?', 'When have you helped someone?'],
        ['Hvad kostede det dig?', 'What did it cost you?'],
      ],
    ],
    [
      'made-or-built',
      ['Noget, du har skabt', 'Something you made'],
      [
        'Hvad har du lavet eller bygget, som du er stolt af?',
        'What have you made or built that you are proud of?',
      ],
      [
        ['Hvad har du lavet derhjemme?', 'What have you made at home?'],
        ['Hvad har du lavet på dit arbejde?', 'What have you made at work?'],
        ['Hvem hjalp dig på vej?', 'Who helped you along the way?'],
      ],
    ],
    [
      'proud-of-people',
      ['Mennesker, du er stolt af', 'People you are proud of'],
      ['Hvem er du stolt af, og hvorfor?', 'Who are you proud of, and why?'],
      [
        ['Hvem i din familie er du stolt af?', 'Who in your family are you proud of?'],
        ['Er der en ven eller kollega?', 'Is there a friend or colleague?'],
        ['Hvad har de gjort?', 'What have they done?'],
      ],
    ],
  ]),
  broad('today', [
    [
      'life-taught',
      ['Det, livet har lært dig', 'What life has taught you'],
      ['Hvad har livet lært dig?', 'What has life taught you?'],
      [
        ['Hvad ville du gerne have vidst tidligere?', 'What do you wish you had known earlier?'],
        ['Hvad har du lært af andre?', 'What have you learned from others?'],
        ['Hvad ville du gøre anderledes?', 'What would you do differently?'],
      ],
    ],
    [
      'life-today',
      ['Dit liv i dag', 'Your life today'],
      ['Hvordan ser dit liv ud i dag?', 'What does your life look like today?'],
      [
        ['Hvordan ser en god dag ud?', 'What does a good day look like?'],
        ['Hvem ser du mest?', 'Who do you see the most?'],
        ['Hvad holder du af at lave?', 'What do you like doing?'],
      ],
    ],
    [
      'looking-ahead',
      ['Det, du glæder dig til', 'What you look forward to'],
      ['Hvad glæder du dig til?', 'What are you looking forward to?'],
      [
        [
          'Hvad glæder du dig til i de kommende år?',
          'What are you looking forward to in the years to come?',
        ],
        ['Hvad vil du gerne nå?', 'What do you want to get done?'],
        ['Hvad håber du, læserne tager med?', 'What do you hope the readers take with them?'],
      ],
    ],
  ]),
];
