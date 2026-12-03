import { OPEN_TOPIC_MINUTES } from '@storvify/shared';
import type { TemplateTopic } from '../types';
import { topicCatalog } from './topics';

// Det åbne emnekatalog ("Hele mit liv" fra version 3). Samme emner som
// kataloget, men hvert emne har ét åbent hovedspørgsmål ("Fortæl om din
// barndom") og en liste med idéer til, hvad man kan fortælle om, i stedet for
// tre faste spørgsmål. Man fortæller frit, og når der er fortalt
// OPEN_TOPIC_MINUTES, fylder AI'ens opfølgende spørgsmål emnets to sidste trin
// (docs/STORY_FLOW.md, "Åbne emner"). Bankens sekundære spørgsmål til emnets
// første hovedspørgsmål står stadig under "Et andet spørgsmål" til dem, der
// hellere vil have et konkret spørgsmål.
//
// Nøgle, titel, gruppe og livsfaser kommer fra kataloget, så svar, valg og
// bankens spørgsmål hører til det samme emne i begge. Idéerne er stikord på
// højst fire ord, ikke spørgsmål, så de kan stå som små mærkater, og passer
// til alle aldre. "Da du var barn" nævner
// også hjemmet og skolen, for de to emner er ikke med i forslaget.
function open(key: string, da: string, en: string, ideas: [string, string][]): TemplateTopic {
  const topic = topicCatalog.find((item) => item.key === key);
  if (!topic) throw new Error(`Unknown catalog topic: ${key}`);
  return {
    ...topic,
    followUpMinutes: OPEN_TOPIC_MINUTES,
    questions: [
      [
        {
          key: 'open',
          text: { da, en },
          prompts: ideas.map(([ida, ien]) => ({ da: ida, en: ien })),
        },
      ],
    ],
    prompts: [],
  };
}

export const openTopicCatalog: TemplateTopic[] = [
  open(
    'core',
    'Fortæl den historie fra dit liv, du altid ender med at fortælle',
    'Tell the story from your life that you always end up telling',
    [
      ['Hvor og hvornår', 'Where and when'],
      ['Hvem der var med', 'Who was there'],
      ['Hvad der skete', 'What happened'],
      ['Hvordan det endte', 'How it ended'],
      ['Hvorfor du fortæller den', 'Why you tell it'],
      ['Hvad familien siger', 'What your family says'],
      ['Hvordan den begyndte', 'How it began'],
      ['Det sjoveste øjeblik', 'The funniest moment'],
      ['Hvem der hører den', 'Who hears it'],
    ],
  ),
  open('childhood', 'Fortæl om din barndom', 'Tell us about your childhood', [
    ['Dine første år', 'Your earliest years'],
    ['Der, hvor I boede', 'Where you lived'],
    ['Dine forældre', 'Your parents'],
    ['Dine søskende', 'Your brothers and sisters'],
    ['Dine bedsteforældre', 'Your grandparents'],
    ['Dine venner', 'Your friends'],
    ['Leg og fritid', 'Play and spare time'],
    ['Din skolegang', 'Your schooling'],
    ['Ferier og højtider', 'Holidays and celebrations'],
    ['Dine yndlingslege', 'Your favourite games'],
    ['Mad, du husker', 'Food you remember'],
    ['Dit kæledyr', 'Your pet'],
    ['Pligter derhjemme', 'Chores at home'],
  ]),
  open('home', 'Fortæl om det sted, du voksede op', 'Tell us about the place where you grew up', [
    ['Huset eller lejligheden', 'The house or flat'],
    ['Dit værelse', 'Your room'],
    ['Haven eller gården', 'The garden or yard'],
    ['Naboerne', 'The neighbours'],
    ['Byen eller egnen', 'The town or the area'],
    ['Fødselsdage og fester derhjemme', 'Birthdays and parties at home'],
    ['Lyde og lugte', 'Sounds and smells'],
    ['Køkkenet', 'The kitchen'],
    ['Aftensmaden', 'Dinner'],
    ['Jeres kæledyr', 'Your pets'],
    ['Dit yndlingssted', 'Your favourite place'],
  ]),
  open('school', 'Fortæl om dine skoleår', 'Tell us about your school years', [
    ['Skolen og vejen derhen', 'The school and the way there'],
    ['Dine lærere', 'Your teachers'],
    ['Dine klassekammerater', 'Your classmates'],
    ['Dine yndlingsfag', 'Your favourite subjects'],
    ['Frikvartererne', 'The breaks'],
    ['Lejrskoler og udflugter', 'School trips and outings'],
    ['Tiden efter skole', 'After school'],
    ['Første skoledag', 'Your first day'],
    ['Vejen hjem', 'The way home'],
    ['Dine bedste venner', 'Your best friends'],
    ['Eksamen og karakterer', 'Exams and grades'],
  ]),
  open('teens', 'Fortæl om dine teenageår', 'Tell us about your teenage years', [
    ['Dine interesser', 'Your interests'],
    ['Dine venner', 'Your friends'],
    ['Musikken og tøjet', 'The music and the clothes'],
    ['Weekender og fester', 'Weekends and parties'],
    ['Dig og dine forældre', 'You and your parents'],
    ['Den første kæreste', 'Your first sweetheart'],
    ['Fritidsjob og lommepenge', 'After-school jobs and pocket money'],
    ['Dine drømme', 'Your dreams'],
    ['Dit værelse', 'Your room'],
    ['Sport og klubber', 'Sports and clubs'],
    ['Ferier', 'Holidays'],
    ['Konfirmationen', 'Your confirmation'],
  ]),
  open(
    'leaving-home',
    'Fortæl om dengang, du flyttede hjemmefra',
    'Tell us about when you left home',
    [
      ['Hvorfor du flyttede', 'Why you moved'],
      ['Dit første hjem', 'Your first home'],
      ['Dine første penge', 'Your first money'],
      ['Hverdagen det første år', 'Everyday life that first year'],
      ['Uddannelse eller arbejde', 'Education or work'],
      ['Nye mennesker', 'New people'],
      ['Det, du savnede hjemmefra', 'What you missed from home'],
      ['Dagen, du flyttede', 'The day you moved'],
      ['Din første madlavning', 'Your first cooking'],
      ['Besøg hjemme', 'Visits home'],
    ],
  ),
  open('love', 'Fortæl om dem, du har elsket', 'Tell us about the people you have loved', [
    ['Din første forelskelse', 'Your first crush'],
    ['Hvordan I mødtes', 'How you met'],
    ['Den første tid sammen', 'Your first time together'],
    ['Bryllup og store dage', 'A wedding and big days'],
    ['Hverdagen sammen', 'Everyday life together'],
    ['Rejser og ture', 'Trips and journeys'],
    ['Det, I lavede sammen', 'What you did together'],
    ['Det, der var svært', 'What was hard'],
    ['Det første kys', 'The first kiss'],
    ['Jeres første hjem', 'Your first home'],
    ['Jeres skænderier', 'Your arguments'],
    ['Kærlighedsbreve', 'Love letters'],
  ]),
  open('work', 'Fortæl om dit arbejdsliv', 'Tell us about your working life', [
    ['Dit første arbejde', 'Your first job'],
    ['Uddannelse eller læretid', 'Education or apprenticeship'],
    ['Dine arbejdspladser', 'Your workplaces'],
    ['En almindelig arbejdsdag', 'An ordinary working day'],
    ['Kolleger og chefer', 'Colleagues and bosses'],
    ['Stolte øjeblikke', 'Proud moments'],
    ['Skift undervejs', 'Changes along the way'],
    ['Arbejdets betydning', 'What work has meant'],
    ['Den første løn', 'Your first pay'],
    ['En svær dag', 'A hard day'],
    ['Din chef', 'Your boss'],
    ['Sidste arbejdsdag', 'Your last working day'],
  ]),
  open('parenthood', 'Fortæl om at blive forælder', 'Tell us about becoming a parent', [
    ['Da du fik nyheden', 'When you got the news'],
    ['Dagen, barnet kom', 'The day the child arrived'],
    ['De første dage', 'The first days'],
    ['Hverdagen med små børn', 'Everyday life with small children'],
    ['Det, I lavede sammen', 'What you did together'],
    ['Ferier og højtider', 'Holidays and celebrations'],
    ['Det, der overraskede dig', 'What surprised you'],
    ['Hvad børnene lærte dig', 'What your children taught you'],
    ['Navnet', 'The name'],
    ['Søvnløse nætter', 'Sleepless nights'],
    ['Første skoledag', 'The first school day'],
    ['Godnathistorier', 'Bedtime stories'],
  ]),
  open(
    'people',
    'Fortæl om dem, der har betydet mest for dig',
    'Tell us about the people who have mattered most to you',
    [
      ['Dine forældre eller bedsteforældre', 'Your parents or grandparents'],
      ['Din ægtefælle eller partner', 'Your spouse or partner'],
      ['En gammel ven', 'An old friend'],
      ['En lærer eller chef', 'A teacher or boss'],
      ['Hvordan I mødtes', 'How you met'],
      ['Det, de altid sagde', 'What they always said'],
      ['Det, du lærte', 'What you learned'],
      ['En, du savner', 'Someone you miss'],
      ['En bedsteforælder', 'A grandparent'],
      ['En god nabo', 'A good neighbour'],
      ['Et svært farvel', 'A hard goodbye'],
    ],
  ),
  open(
    'the-day',
    'Fortæl om en dag, du aldrig glemmer',
    'Tell us about a day you will never forget',
    [
      ['Hvor og hvornår', 'Where and when'],
      ['Hvem der var med', 'Who was there'],
      ['Fra morgen til aften', 'From morning to evening'],
      ['Vejret og lydene', 'The weather and the sounds'],
      ['Tanker og følelser', 'Thoughts and feelings'],
      ['Det, der skete bagefter', 'What happened afterwards'],
      ['Hvorfor netop den dag', 'Why that day'],
      ['Det, I spiste', 'What you ate'],
      ['Tøjet, du havde på', 'The clothes you wore'],
      ['Billeder fra dagen', 'Pictures from the day'],
    ],
  ),
  open(
    'turning-point',
    'Fortæl om dengang, dit liv tog en ny retning',
    'Tell us about when your life took a new turn',
    [
      ['Livet lige før', 'Life just before'],
      ['Det, der skete', 'What happened'],
      ['Dem, der gav råd', 'Those who gave advice'],
      ['Det, du frygtede', 'What you feared'],
      ['Det, der ændrede sig', 'What changed'],
      ['Hvis det ikke skete', 'If it had not happened'],
      ['Om du fortryder', 'Whether you regret it'],
      ['Den svære beslutning', 'The hard decision'],
      ['Det, du opgav', 'What you gave up'],
      ['Det, du fik', 'What you gained'],
    ],
  ),
  open('proud', 'Fortæl om det, du er stolt af', 'Tell us about what you are proud of', [
    ['Noget, du har lavet', 'Something you made'],
    ['Noget svært, du klarede', 'Something hard you managed'],
    ['Din familie', 'Your family'],
    ['Noget fra dit arbejde', 'Something from your work'],
    ['Da du hjalp nogen', 'When you helped someone'],
    ['Dem, der hjalp dig', 'Those who helped you'],
    ['Det, det kostede dig', 'What it cost you'],
    ['Stolthed over andre', 'Pride in others'],
    ['En pris eller tak', 'An award or thanks'],
    ['Din første succes', 'Your first success'],
    ['Det, andre ikke ved', "What others don't know"],
  ]),
  open('today', 'Fortæl om det, livet har lært dig', 'Tell us about what life has taught you', [
    ['Det, du ved nu', 'What you know now'],
    ['Lært af andre', 'Learned from others'],
    ['Det, du ville ændre', 'What you would change'],
    ['Det, du ville gentage', 'What you would repeat'],
    ['En god dag', 'A good day'],
    ['Fremtiden', 'The future'],
    ['Dit håb for læserne', 'Your hope for the readers'],
    ['Dine vaner', 'Your habits'],
    ['Dem, du holder af', 'The people you love'],
    ['Et godt råd', 'A piece of advice'],
    ['Din taknemmelighed', 'Your gratitude'],
  ]),
];
