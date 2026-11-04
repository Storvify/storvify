import type { BookTemplate } from '../types';

export const workingLifeV1: BookTemplate = {
  id: 'working-life',
  version: 1,
  name: { da: 'Mit arbejdsliv', en: 'My working life' },
  chapters: [
    {
      key: 'first-job',
      title: { da: 'Det første job', en: 'The first job' },
      prompts: {
        da: [
          'Hvad var dit første job, og hvordan fik du det?',
          'Hvordan var din første dag?',
          'Hvad tjente du, og hvad brugte du pengene på?',
        ],
        en: [
          'What was your first job, and how did you get it?',
          'What was your first day like?',
          'What did you earn, and what did you spend it on?',
        ],
      },
    },
    {
      key: 'craft',
      title: { da: 'Faget', en: 'The craft' },
      prompts: {
        da: [
          'Hvad lavede du helt konkret på en arbejdsdag?',
          'Hvem lærte dig faget?',
          'Hvad kunne du, som andre ikke kunne?',
        ],
        en: [
          'What exactly did you do on a working day?',
          'Who taught you the trade?',
          "What could you do that others couldn't?",
        ],
      },
    },
    {
      key: 'colleagues',
      title: { da: 'Kollegerne', en: 'Colleagues' },
      prompts: {
        da: [
          'Hvem arbejdede du tættest sammen med?',
          'Hvad grinede I af på arbejdet?',
          'Hvilken kollega glemmer du aldrig, og hvorfor?',
        ],
        en: [
          'Who did you work most closely with?',
          'What did you laugh about at work?',
          'Which colleague will you never forget, and why?',
        ],
      },
    },
    {
      key: 'achievements',
      title: { da: 'Det, jeg har skabt', en: 'What I built' },
      prompts: {
        da: [
          'Hvad er du mest stolt af at have lavet?',
          'Hvor kan man stadig se dit arbejde i dag?',
          'Hvad ville du gerne have, at folk forstod om dit arbejde?',
        ],
        en: [
          'What are you most proud of having made?',
          'Where can your work still be seen today?',
          'What would you like people to understand about your work?',
        ],
      },
    },
  ],
};
