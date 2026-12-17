import { HttpException, NotFoundException } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import * as schema from '@storvify/db';
import type { Db } from '@storvify/db';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { PROMPT_MIN_SHOWN } from '@storvify/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookIdPipe } from './book-id.pipe';
import { BOOKS_PER_DAY, BooksService } from './books.service';
import { AnalyticsService } from '../analytics/analytics.service';

// Adgang til bøger (#43) mod en rigtig Postgres i processen. auth.users ejes af
// Supabase og laves her i hånden med de kolonner, vi læser.

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';

let service: BooksService;
let db: Db;

beforeEach(async () => {
  const client = new PGlite();
  await client.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create role authenticated;
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values ('${OWNER_ID}', 'ejer@example.com'), ('${OTHER_ID}', 'anden@example.com');
  `);
  // Hele skemaet, fordi en bogs fremskridt læses fra flere tabeller.
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema, undefined, undefined, 'snake_case'),
  );
  for (const statement of statements) await client.exec(statement);
  await client.exec(`insert into profiles (id) values ('${OWNER_ID}'), ('${OTHER_ID}')`);
  db = drizzle(client, { casing: 'snake_case' }) as unknown as Db;
  service = new BooksService(db, {} as Queue, new AnalyticsService(db, null));
});

// Ét kapitel med emner fra kataloget (version 2). Bøger fra før perioderne
// har dem stadig, så reglerne for kataloget testes på dem.
async function catalogBook() {
  const book = await service.create(OWNER_ID, { templateId: 'one-chapter' });
  await db.update(schema.books).set({ templateVersion: 2 }).where(eq(schema.books.id, book.id));
  return book;
}

describe('loft over nye bøger', () => {
  it('en bruger kan højst oprette BOOKS_PER_DAY bøger i døgnet, også når de slettes igen', async () => {
    for (let i = 0; i < BOOKS_PER_DAY; i++) {
      const book = await service.create(OWNER_ID, { templateId: 'life-story' });
      await service.delete(OWNER_ID, book.id);
    }
    await expect(service.create(OWNER_ID, { templateId: 'life-story' })).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});

describe('adgang til bøger', () => {
  it('en bruger kan ikke se eller hente en anden brugers bog', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'life-story' });

    expect((await service.list(OWNER_ID)).map((b) => b.id)).toEqual([book.id]);
    expect(await service.list(OTHER_ID)).toEqual([]);
    await expect(service.get(OTHER_ID, book.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('omslagets farve', () => {
  it('nye bøger får skiftevis bordeaux, koral og creme', async () => {
    const colors = [];
    for (let i = 0; i < 4; i++) {
      colors.push((await service.create(OWNER_ID, { templateId: 'life-story' })).coverColor);
    }
    expect(colors).toEqual(['bordeaux', 'coral', 'cream', 'bordeaux']);
  });

  it('kun skaberen kan skifte farven', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'life-story' });
    await db.insert(schema.bookAccess).values({ bookId: book.id, userId: OTHER_ID, role: 'recipient' });

    await expect(service.updateCover(OTHER_ID, book.id, { coverColor: 'cream' })).rejects.toThrow();
    expect((await service.updateCover(OWNER_ID, book.id, { coverColor: 'cream' })).coverColor).toBe('cream');
  });
});

describe('måling af bogens trin', () => {
  it('et nyt trin måles én gang og kun med analyse-samtykke', async () => {
    const capture = vi.fn();
    const tracked = new BooksService(db, {} as Queue, new AnalyticsService(db, { capture, shutdown: vi.fn() }));

    const before = await tracked.create(OWNER_ID, { templateId: 'life-story' });
    await tracked.get(OWNER_ID, before.id);
    expect(capture).not.toHaveBeenCalled();

    await db.update(schema.profiles).set({ analyticsConsentAt: new Date() }).where(eq(schema.profiles.id, OWNER_ID));
    const after = await tracked.create(OWNER_ID, { templateId: 'life-story' });
    await tracked.get(OWNER_ID, after.id);
    await tracked.list(OWNER_ID);

    expect(capture.mock.calls).toEqual([
      [{ distinctId: OWNER_ID, event: 'book_stage_reached', properties: { stage: 'setup', template: 'life-story' } }],
    ]);
  });
});

describe('bogens korte kode', () => {
  it('koden og uuid\'en finder samme bog, og en ukendt kode giver 404', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'life-story' });
    const pipe = new BookIdPipe(db);

    expect(book.code).toMatch(/^[a-z2-9]{8}$/);
    expect(await pipe.transform(book.code!)).toBe(book.id);
    expect(await pipe.transform(book.id)).toBe(book.id);
    await expect(pipe.transform('zzzzzzzz')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ledende spørgsmål efter alder', () => {
  afterEach(() => vi.restoreAllMocks());

  const born = (birthDate: string) =>
    db.update(schema.profiles).set({ birthDate }).where(eq(schema.profiles.id, OWNER_ID));
  const opener = async (bookId: string) =>
    (await service.getStory(OWNER_ID, bookId)).topics[0]!.question!;
  const newBook = async () => (await catalogBook()).id;

  it('kun de ældste kan blive spurgt om generationer eller børnebørn', async () => {
    // 0 og 0,25 rammer de to formuleringer, der kun er til de ældste.
    for (const random of [0, 0.25]) {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      await born('1991-01-01');
      expect(await opener(await newBook())).not.toMatch(/generationer|børnebørn/);
      await born('1950-01-01');
      expect(await opener(await newBook())).toMatch(/generationer|børnebørn/);
    }
  });

  it('en bog beholder den formulering, den fik første gang', async () => {
    await born('1991-01-01');
    const bookId = await newBook();
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) seen.add(await opener(bookId));
    expect(seen.size).toBe(1);
  });

  it('den formulering, der har fået flest til at fortælle længe, vælges', async () => {
    await born('1991-01-01');
    for (const optionKey of ['told-most', 'always-end-up', 'everyone-knows']) {
      for (let i = 0; i < PROMPT_MIN_SHOWN; i++) {
        const bookId = await newBook();
        await db
          .insert(schema.bookPromptChoices)
          .values({ bookId, topicKey: 'core', slot: 0, optionKey, lifeStage: 'middle' });
        const [session] = await db.insert(schema.interviewSessions).values({ bookId }).returning();
        await db.insert(schema.interviewMessages).values({
          sessionId: session!.id,
          topicKey: 'core',
          audioPath: 'lyd.webm',
          audioDurationMs: optionKey === 'always-end-up' ? 600_000 : 60_000,
        });
      }
    }
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    expect(await opener(await newBook())).toContain('ender du altid med at fortælle');
  });

  // Opfølgninger får folk til at fortælle mere, uanset hvordan hovedspørgsmålet
  // var formuleret. Tæller de med, vinder en formulering på et forkert grundlag.
  it('svar på opfølgende spørgsmål tæller ikke, når formuleringen vælges', async () => {
    await born('1991-01-01');
    for (const optionKey of ['told-most', 'always-end-up', 'everyone-knows']) {
      for (let i = 0; i < PROMPT_MIN_SHOWN; i++) {
        const bookId = await newBook();
        await db
          .insert(schema.bookPromptChoices)
          .values({ bookId, topicKey: 'core', slot: 0, optionKey, lifeStage: 'middle' });
        const [session] = await db.insert(schema.interviewSessions).values({ bookId }).returning();
        await db.insert(schema.interviewMessages).values({
          sessionId: session!.id,
          topicKey: 'core',
          audioPath: 'lyd.webm',
          audioDurationMs: optionKey === 'always-end-up' ? 120_000 : 60_000,
        });
        if (optionKey === 'told-most') {
          const [question] = await db
            .insert(schema.topicFollowUps)
            .values({ bookId, topicKey: 'core', kind: 'deeper', text: 'Hvem var med?' })
            .returning();
          await db.insert(schema.interviewMessages).values({
            sessionId: session!.id,
            topicKey: 'core',
            audioPath: 'mere.webm',
            audioDurationMs: 600_000,
            followUpId: question!.id,
          });
        }
      }
    }
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    expect(await opener(await newBook())).toContain('ender du altid med at fortælle');
  });

  it('en bog med en formulering, der ikke længere findes, får en ny og beholder den', async () => {
    await born('1991-01-01');
    const bookId = await newBook();
    await db
      .insert(schema.bookPromptChoices)
      .values({ bookId, topicKey: 'core', slot: 0, optionKey: 'udgaaet', lifeStage: 'middle' });
    const seen = new Set<string>();
    for (const random of [0, 0.3, 0.6, 0.9]) {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      seen.add(await opener(bookId));
    }
    expect(seen.size).toBe(1);
  });
});

describe('bogens emner', () => {
  const born = (birthDate: string) =>
    db.update(schema.profiles).set({ birthDate }).where(eq(schema.profiles.id, OWNER_ID));
  const keys = async (bookId: string) =>
    (await service.getStory(OWNER_ID, bookId)).topics.map((t) => t.key);
  const answer = async (bookId: string, topicKey: string, content = 'Svar', questionIndex?: number) => {
    const [session] = await db
      .insert(schema.interviewSessions)
      .values({ bookId })
      .onConflictDoUpdate({ target: schema.interviewSessions.bookId, set: { bookId } })
      .returning();
    await db
      .insert(schema.interviewMessages)
      .values({ sessionId: session!.id, topicKey, content, questionIndex });
  };
  const custom = (topics: string[]) => ({
    step: 'topics' as const,
    answers: { mode: 'custom' as const, topics },
  });

  it('emnerne vælges i opsætningen, men ikke i bøger fra før kataloget', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'one-chapter' });
    expect(book.setupStep).toBe('topics');

    const old = await service.create(OWNER_ID, { templateId: 'one-chapter' });
    await db.update(schema.books).set({ templateVersion: 1 }).where(eq(schema.books.id, old.id));
    expect((await service.get(OWNER_ID, old.id)).setupStep).toBeNull();
  });

  it('en ny bog oprettes med emnerne fra kataloget, så opsætningen er færdig', async () => {
    const catalog = await service.getTemplateTopics(OWNER_ID, 'life-story', 'da');
    const order = [...catalog.order].reverse();
    const book = await service.create(OWNER_ID, {
      templateId: 'life-story',
      topics: { mode: 'suggested', topics: order },
    });
    expect(book.setupStep).toBeNull();
    expect(await keys(book.id)).toEqual(order);
    await expect(service.getTemplateTopics(OWNER_ID, 'legacy', 'da')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  // "Hele mit liv" fra version 4: man står ikke over for hele emnet på første
  // trin. Hvert emne har tre trin med et underemne, et spørgsmål og tre
  // hjælpespørgsmål.
  it('en ny Livshistorie har tre trin pr. emne med underemne, spørgsmål og tre hjælpespørgsmål', async () => {
    const book = await service.create(OWNER_ID, { templateId: 'life-story' });
    const { topics } = await service.getStory(OWNER_ID, book.id, 'da');
    const childhood = topics.find((topic) => topic.key === 'childhood')!;

    expect(childhood.ideas).toBe(true);
    expect(childhood.followUpMinutes).toBeNull();
    expect(childhood.mainQuestions.map((question) => [question.subtopic, question.text])).toEqual([
      ['Dine allerførste år', 'Hvad husker du fra dine allerførste år?'],
      ['Da du begyndte i skole', 'Hvordan var det at begynde i skole?'],
      ['Dine sidste år som barn', 'Hvad fyldte mest i dine sidste år som barn?'],
    ]);
    expect(childhood.mainQuestions[1]!.prompts).toEqual([
      'Hvordan var din første skoledag?',
      'Hvem var dine lærere og kammerater?',
      'Hvordan kom du til og fra skole?',
    ]);
    for (const topic of topics) {
      expect(topic.mainQuestions.map((question) => question.prompts.length)).toEqual([3, 3, 3]);
    }
  });

  // "Hele mit liv" kan fortælles på to måder (version 4): tre brede spørgsmål
  // pr. emne eller ét åbent. Et svar er gemt med spørgsmålets nummer, så et
  // emne med svar beholder de spørgsmål, det blev fortalt til.
  describe('to måder at fortælle på', () => {
    const topics = ['childhood', 'teens', 'love', 'work', 'people', 'the-day', 'proud', 'today'];
    const questions = async (bookId: string, key: string) =>
      (await service.getStory(OWNER_ID, bookId, 'da')).topics
        .find((topic) => topic.key === key)!
        .mainQuestions.map((question) => question.text);

    it('et skift gælder emnerne uden svar, og et emne med svar beholder sin måde', async () => {
      const book = await service.create(OWNER_ID, { templateId: 'life-story' });
      // Før emnerne er valgt, er bogen ikke i interviewet.
      await expect(service.setTopicShape(OWNER_ID, book.id, 'open')).rejects.toThrow();
      await service.saveSetupStep(OWNER_ID, book.id, custom(topics));
      await answer(book.id, 'childhood', 'Vi boede i Ribe.', 0);

      const story = await service.setTopicShape(OWNER_ID, book.id, 'open', 'da');
      expect(story.shape).toBe('open');
      expect(await questions(book.id, 'teens')).toEqual(['Fortæl om dine teenageår']);
      expect(await questions(book.id, 'childhood')).toEqual([
        'Hvad husker du fra dine allerførste år?',
        'Hvordan var det at begynde i skole?',
        'Hvad fyldte mest i dine sidste år som barn?',
      ]);

      // Tilbage igen: det emne, der blev fortalt åbent, bliver åbent.
      await answer(book.id, 'teens', 'Jeg spillede håndbold.', 0);
      await service.setTopicShape(OWNER_ID, book.id, 'broad', 'da');
      expect(await questions(book.id, 'teens')).toEqual(['Fortæl om dine teenageår']);
      expect(await questions(book.id, 'love')).toHaveLength(3);
    });

    // Bankens reservespørgsmål ("Et andet spørgsmål") er skrevet til
    // katalogets faste hovedspørgsmål og hører ikke til underemnerne.
    it('underemnerne får ikke bankens reservespørgsmål', async () => {
      const book = await service.create(OWNER_ID, { templateId: 'life-story' });
      await service.saveSetupStep(OWNER_ID, book.id, custom(topics));
      await db.insert(schema.questions).values({
        text: 'Havde du et kæledyr?',
        category: 'childhood',
        type: 'person',
        narrator: 'self',
        topicKey: 'childhood',
        topicQuestion: 0,
      });

      const { topics: told } = await service.getStory(OWNER_ID, book.id, 'da');
      expect(told.find((topic) => topic.key === 'childhood')!.mainQuestions[0]!.reserves).toEqual([]);
    });

    it('"Ret emner" beholder måden', async () => {
      const book = await service.create(OWNER_ID, { templateId: 'life-story' });
      await service.saveSetupStep(OWNER_ID, book.id, custom(topics));
      await service.setTopicShape(OWNER_ID, book.id, 'open', 'da');

      await service.updateTopics(OWNER_ID, book.id, { topics: [...topics].reverse() });

      expect((await service.getStory(OWNER_ID, book.id)).shape).toBe('open');
      expect(await questions(book.id, 'love')).toEqual(['Fortæl om dem, du har elsket']);
    });
  });

  it('"Hjælp mig på vej" vælger emner, der passer til alderen', async () => {
    const suggested = async () => {
      const { id } = await service.create(OWNER_ID, { templateId: 'life-story' });
      await service.saveSetupStep(OWNER_ID, id, {
        step: 'topics',
        answers: { mode: 'suggested', topics: ['core'] },
      });
      return keys(id);
    };
    await born('2001-01-01');
    expect(await suggested()).not.toContain('parenthood');
    await born('1970-01-01');
    expect(await suggested()).toContain('parenthood');
  });

  it('bogen har de valgte emner i brugerens rækkefølge, inden for grænserne', async () => {
    const { id } = await catalogBook();
    await expect(
      service.saveSetupStep(OWNER_ID, id, custom(['love', 'core', 'today', 'people'])),
    ).rejects.toThrow();

    const book = await service.saveSetupStep(
      OWNER_ID,
      id,
      custom(['today', 'love', 'core', 'people', 'childhood']),
    );
    expect(book.setupStep).toBeNull();
    expect(await keys(id)).toEqual(['today', 'love', 'core', 'people', 'childhood']);
    expect(book.topics.total).toBe(5);
  });

  it('"Hjælp mig på vej" beholder forslagene i den rækkefølge, brugeren lagde dem', async () => {
    await born('1970-01-01');
    const { id } = await catalogBook();
    const order = [...(await service.getTopics(OWNER_ID, id)).order].reverse();
    await service.saveSetupStep(OWNER_ID, id, {
      step: 'topics',
      answers: { mode: 'suggested', topics: order },
    });
    expect(await keys(id)).toEqual(order);
  });

  it('et emne med svar kan ikke fravælges, et uden svar kan', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'work', 'today', 'people']));
    await answer(id, 'core');

    await expect(
      service.updateTopics(OWNER_ID, id, {
        topics: ['love', 'work', 'today', 'people', 'childhood'],
      }),
    ).rejects.toThrow();
    await service.updateTopics(OWNER_ID, id, {
      topics: ['core', 'work', 'today', 'people', 'childhood'],
    });
    expect(await keys(id)).toEqual(['core', 'work', 'today', 'people', 'childhood']);
  });

  it('et emne er først fortalt, når der står noget i et af svarene', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'today', 'people', 'childhood']));
    const core = async () =>
      (await service.getStory(OWNER_ID, id)).topics.find((t) => t.key === 'core')!.status;

    // En tavs optagelse bliver skrevet ned som tom tekst.
    await answer(id, 'core', '  ');
    expect(await core()).toBe('todo');
    expect((await service.get(OWNER_ID, id)).topics.done).toBe(0);

    await answer(id, 'core', 'Jeg voksede op ved havnen.');
    expect(await core()).toBe('done');
    expect((await service.get(OWNER_ID, id)).topics.done).toBe(1);
  });

  it('et andet spørgsmål bliver stående, indtil emnet har svar', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'today', 'people', 'childhood']));
    const question = async () =>
      (await service.getStory(OWNER_ID, id)).topics.find((t) => t.key === 'love')!.question;

    const first = await question();
    await service.swapQuestion(OWNER_ID, id, 'love');
    const second = await question();
    expect(second).not.toBe(first);
    expect(await question()).toBe(second);

    await answer(id, 'love');
    await expect(service.swapQuestion(OWNER_ID, id, 'love')).rejects.toThrow();
  });

  it('et svar på emnets andet hovedspørgsmål låser ikke formuleringen af det første', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'today', 'people', 'childhood']));
    const love = async () => (await service.getStory(OWNER_ID, id)).topics.find((t) => t.key === 'love')!;

    expect((await love()).mainQuestions).toHaveLength(3);
    await answer(id, 'love', 'Vi mødtes til en fest.', 1);
    const first = (await love()).mainQuestions[0]!;
    await service.swapQuestion(OWNER_ID, id, 'love', first.options.at(-1)!.key, 0);
    expect((await love()).mainQuestions[0]!.text).toBe(first.options.at(-1)!.question);
    await expect(service.swapQuestion(OWNER_ID, id, 'love', undefined, 1)).rejects.toThrow();
  });

  it('fortælleren kan vælge et bestemt spørgsmål på listen', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'today', 'people', 'childhood']));
    const love = async () => (await service.getStory(OWNER_ID, id)).topics.find((t) => t.key === 'love')!;

    const last = (await love()).questions.at(-1)!;
    await service.swapQuestion(OWNER_ID, id, 'love', last.key);
    expect((await love()).question).toBe(last.question);

    await expect(service.swapQuestion(OWNER_ID, id, 'love', 'findes-ikke')).rejects.toThrow();
  });

  it('ledetrådene skifter med spørgsmålet', async () => {
    const { id } = await catalogBook();
    await service.saveSetupStep(OWNER_ID, id, custom(['core', 'love', 'today', 'people', 'childhood']));
    const prompts = async () =>
      (await service.getStory(OWNER_ID, id)).topics.find((t) => t.key === 'love')!.prompts;

    const first = await prompts();
    await service.swapQuestion(OWNER_ID, id, 'love');
    expect(await prompts()).not.toEqual(first);
  });
});

describe('Ét kapitel af livet: én periode', () => {
  const period = (topics: string[], ownTitle?: string) => ({
    templateId: 'one-chapter' as const,
    topics: { mode: 'custom' as const, topics, ownTitle },
  });

  it('bogen får den valgte periode og de fire faste kapitler om den, og kun én periode', async () => {
    const book = await service.create(OWNER_ID, period(['teens']));
    const story = await service.getStory(OWNER_ID, book.id);
    expect(story.topics.map((t) => t.key)).toEqual([
      'teens',
      'period-everyday',
      'period-people',
      'period-day',
      'period-today',
    ]);
    await expect(service.create(OWNER_ID, period(['teens', 'childhood']))).rejects.toThrow();
  });

  it('de faste kapitler hedder noget om den valgte periode, men ikke om en egen periode', async () => {
    const childhood = await service.create(OWNER_ID, period(['childhood']));
    const titles = (await service.getStory(OWNER_ID, childhood.id)).topics.slice(1).map((t) => t.title);
    expect(titles).toEqual([
      'Hverdagen som barn',
      'Menneskene i din barndom',
      'En dag fra din barndom',
      'Det, barndommen lærte dig',
    ]);

    const own = await service.create(OWNER_ID, period(['own'], 'Årene i Grønland'));
    const [, everyday] = (await service.getStory(OWNER_ID, own.id)).topics;
    expect(everyday!.title).toBe('Hverdagen i den tid');
  });

  it('en egen periode skal have et navn, og om den spørges først efter 5 minutter', async () => {
    await expect(service.create(OWNER_ID, period(['own']))).rejects.toThrow();

    const book = await service.create(OWNER_ID, period(['own'], 'Årene i Grønland'));
    const [own] = (await service.getStory(OWNER_ID, book.id)).topics;
    expect(own!.title).toBe('Årene i Grønland');
    expect(own!.question).toBe('Fortæl om Årene i Grønland');
    expect(own!.followUpMinutes).toBe(5);
  });
});
