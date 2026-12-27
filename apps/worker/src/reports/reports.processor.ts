import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { books, giftCards, isTester, orders, profiles, realBook, type Db } from '@storvify/db';
import { QUEUES, TIME_ZONE } from '@storvify/shared';
import { Queue } from 'bullmq';
import { and, eq, gte, lt, not, sql } from 'drizzle-orm';
import { ENV } from 'varlock/env';
import { DB } from '../db/db.module';
import { sendMail } from '../mail/mail';
import { scheduleInProduction } from '../schedule';
import { reportMail } from './report-mail';

const DAILY_REPORT = 'daily-signups';
const REPORT_EMAIL = 'mail@arzonic.com';

interface Day {
  start: Date;
  end: Date;
}

interface DayNumbers {
  signups: number;
  books: number;
  paidBooks: number;
  // Øre, kun DKK, som omsætningen i admin.
  revenue: number;
  failedJobs: number;
}

/**
 * Hver morgen kl. 7 (dansk tid) en mail med gårsdagens tal og samme dag ugen
 * før. Kun tal, ingen oplysninger om brugerne. Tallene regnes som på
 * overblikket i admin: testbrugere, deres bøger og testgavekort tæller ikke.
 */
@Processor(QUEUES.reports)
export class ReportsProcessor extends WorkerHost implements OnModuleInit, OnModuleDestroy {
  // Alle køer, så fejlede jobs kan tælles, også dem workeren ikke selv har sat op her.
  private readonly queues = Object.values(QUEUES).map(
    (name) => new Queue(name, { connection: { url: ENV.REDIS_URL } }),
  );

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.reports) private readonly queue: Queue,
  ) {
    super();
  }

  // Idempotent: samme id opdaterer planen i stedet for at lave en ny.
  async onModuleInit() {
    await scheduleInProduction(this.queue, DAILY_REPORT, { pattern: '0 7 * * *', tz: TIME_ZONE });
  }

  async onModuleDestroy() {
    await Promise.all(this.queues.map((queue) => queue.close()));
  }

  async process(): Promise<void> {
    const yesterday = await this.day(1);
    const lastWeek = await this.day(8);
    const now = await this.numbers(yesterday);
    const before = await this.numbers(lastWeek);

    const date = new Intl.DateTimeFormat('da-DK', { dateStyle: 'long', timeZone: TIME_ZONE }).format(
      yesterday.start,
    );
    const kr = (ore: number) => `${new Intl.NumberFormat('da-DK').format(Math.round(ore / 100))} kr.`;
    const line = (label: string, key: keyof DayNumbers, format: (n: number) => string = String) => ({
      label,
      now: format(now[key]),
      before: format(before[key]),
    });
    const users = now.signups === 1 ? 'ny bruger' : 'nye brugere';

    await sendMail({
      to: REPORT_EMAIL,
      from: 'noreply',
      ...reportMail({
        subject: `Storvify: ${now.signups} ${users} ${date}`,
        date,
        lines: [
          line('Nye brugere', 'signups'),
          line('Nye bøger', 'books'),
          line('Betalte bøger', 'paidBooks'),
          line('Omsætning', 'revenue', kr),
          line('Fejlede jobs', 'failedJobs'),
        ],
      }),
    });
  }

  // Døgnet for `daysAgo` dage siden i dansk tid, uanset serverens tidszone og sommertid.
  private async day(daysAgo: number): Promise<Day> {
    const midnight = (days: number) =>
      sql<string>`(date_trunc('day', now() at time zone ${TIME_ZONE}) - make_interval(days => ${days})) at time zone ${TIME_ZONE}`;
    const [row] = await this.db.execute<{ start: string; end: string }>(
      sql`select ${midnight(daysAgo)} as start, ${midnight(daysAgo - 1)} as end`,
    );
    return { start: new Date(row!.start), end: new Date(row!.end) };
  }

  // Forespørgslerne køres én ad gangen (se analytics() i api'ens metrics.service.ts).
  private async numbers({ start, end }: Day): Promise<DayNumbers> {
    const within = (column: Parameters<typeof gte>[0]) => and(gte(column, start), lt(column, end));
    const count = { count: sql<number>`count(*)::int` };

    const [signups] = await this.db
      .select(count)
      .from(profiles)
      .where(and(within(profiles.createdAt), not(isTester(profiles.id))));
    const [started] = await this.db.select(count).from(books).where(and(within(books.createdAt), realBook));
    const [paid] = await this.db.select(count).from(books).where(and(within(books.paidAt), realBook));
    const [bookRevenue] = await this.db
      .select({ sum: sql<number>`coalesce(sum(${orders.amount}), 0)::int` })
      .from(orders)
      .where(and(within(orders.paidAt), eq(orders.currency, 'dkk')));
    const [giftRevenue] = await this.db
      .select({ sum: sql<number>`coalesce(sum(${giftCards.amount}), 0)::int` })
      .from(giftCards)
      .where(and(within(giftCards.paidAt), eq(giftCards.currency, 'dkk')));

    return {
      signups: signups?.count ?? 0,
      books: started?.count ?? 0,
      paidBooks: paid?.count ?? 0,
      revenue: (bookRevenue?.sum ?? 0) + (giftRevenue?.sum ?? 0),
      failedJobs: await this.failedJobs(start, end),
    };
  }

  // Job, der fejlede for sidste gang i døgnet. Job, der fjernes ved fejl
  // (opfølgende spørgsmål, stemmeprøven, bogens oplæsning), kan ikke tælles.
  private async failedJobs(start: Date, end: Date): Promise<number> {
    let failed = 0;
    for (const queue of this.queues) {
      for (const job of await queue.getFailed()) {
        if (job.finishedOn && job.finishedOn >= start.getTime() && job.finishedOn < end.getTime()) failed += 1;
      }
    }
    return failed;
  }
}
