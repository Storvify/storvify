import { useAdminMetrics } from '@storvify/api-client';
import { PostProfileSchema, WEEKLY_POST_TARGET, type AdminPost } from '@storvify/shared';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BarChart } from '../components/bar-chart';
import { Card } from '../components/card';
import { Delta } from '../components/delta';
import { Funnel } from '../components/funnel';
import { CheckIcon, ChevronRightIcon } from '../components/icons';
import { Meter } from '../components/meter';
import { groupPosts } from '../components/post-groups';
import { ProgressRing } from '../components/progress-ring';
import { Roll } from '../components/roll';
import { Bone } from '../components/skeleton';
import { Figure } from '../components/stat-tile';
import { useI18n, type Key } from '../i18n/i18n';
import { localDay, weekNumber } from '../lib/dates';
import { duration, ease, stagger } from '../lib/motion';
import { paths } from '../lib/paths';
import { useQueues, type QueueCount } from '../lib/use-queues';
import { useWeekPosts } from '../lib/week-posts';

type Queue = { label: Key; to: string; count: QueueCount };

// Kortene toner kun ind første gang i sessionen, ikke hver gang man kommer tilbage.
let entered = false;

// Forsiden svarer på tre spørgsmål: hvem venter på os, hvad går ud, og går det
// fremad. Tallene er de seneste 30 dage (GET /admin/metrics).
export function Overview() {
  const { t } = useI18n();
  const counts = useQueues();
  const { questionReports, textReports } = counts;
  const both =
    typeof questionReports === 'number' && typeof textReports === 'number'
      ? questionReports + textReports
      : questionReports === null || textReports === null
        ? null
        : undefined;
  const queues: Queue[] = [
    { label: 'nav.contact', to: paths.contactRequests, count: counts.contact },
    { label: 'users.tab.refunds', to: paths.refunds, count: counts.refunds },
    { label: 'today.draftsQueue', to: paths.social, count: counts.drafts },
    { label: 'social.tab.comments', to: paths.comments, count: counts.comments },
    {
      label: 'followUps.title',
      // Er der kun meldt tekst, går linket dertil.
      to: textReports && !questionReports ? paths.chapterReports : paths.followUps,
      count: both,
    },
    { label: 'nav.feedback', to: paths.feedback, count: counts.feedback },
  ];

  return (
    <>
      <h1 className="sr-only">{t('overview.title')}</h1>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        <Enter index={0} className="xl:col-span-5">
          <Today queues={queues} />
        </Enter>
        <Enter index={1} className="xl:col-span-5 xl:col-start-1 xl:row-span-2 xl:row-start-2">
          <Waiting queues={queues} />
        </Enter>
        <Enter index={2} className="md:col-span-2 xl:col-span-7 xl:col-start-6 xl:row-start-1">
          <Signups />
        </Enter>
        <Enter index={3} className="md:col-span-2 xl:col-span-7">
          <WeekPosts />
        </Enter>
        <Enter index={4} className="xl:col-span-4">
          <Paying />
        </Enter>
        <Enter index={5} className="xl:col-span-3">
          <Visitors />
        </Enter>
      </div>
    </>
  );
}

function Enter({
  index,
  className,
  children,
}: {
  index: number;
  className: string;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  useEffect(() => {
    entered = true;
  }, []);
  return (
    <motion.div
      initial={entered || still ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out, delay: index * stagger }}
      className={`grid min-w-0 grid-cols-1 ${className}`}
    >
      {children}
    </motion.div>
  );
}

const LIT_KEY = 'storvify-admin-lit';

/** Om ringen skal lyse op nu: når det sidste klares, og højst én gang om dagen. */
function useLit(allClear: boolean) {
  const [was, setWas] = useState(allClear);
  const [lit, setLit] = useState(false);
  if (was !== allClear) {
    setWas(allClear);
    setLit(allClear && !litToday());
  }
  useEffect(() => {
    if (lit) {
      try {
        localStorage.setItem(LIT_KEY, localDay(new Date()));
      } catch {
        // Uden storage lyser den blot igen næste gang.
      }
    }
  }, [lit]);
  return lit;
}

function litToday() {
  try {
    return localStorage.getItem(LIT_KEY) === localDay(new Date());
  } catch {
    return false;
  }
}

function Today({ queues }: { queues: Queue[] }) {
  const { t, locale } = useI18n();
  const { list } = useWeekPosts();
  const now = new Date();
  const known = queues.every((queue) => queue.count !== undefined);
  const failed = queues.some((queue) => queue.count === null);
  const waiting = queues.reduce((sum, queue) => sum + (queue.count ?? 0), 0);
  const cleared = queues.filter((queue) => queue.count === 0).length;
  const lit = useLit(known && !failed && waiting === 0);
  const next = groupPosts(list.data?.items ?? [])
    .filter((post) => post.status === 'approved' && new Date(post.scheduledAt) >= now)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(now);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(now);

  return (
    <section className="flex flex-col justify-between gap-6 rounded-box border border-line bg-base-200 p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="first-letter:uppercase">{weekday}</p>
          <p className="sv-display mt-1 whitespace-nowrap text-3xl sm:text-[34px]">
            {day.replace(/\.$/, '')}
          </p>
          <p className="mt-2 text-lg font-medium" aria-live="polite">
            {!known ? (
              <Bone className="h-7 w-24 bg-base-content/10" />
            ) : waiting === 0 ? (
              t(failed ? 'today.queueError' : 'today.clear')
            ) : (
              <Roll value={waiting}>{t('today.waiting', { count: waiting })}</Roll>
            )}
          </p>
        </div>
        <ProgressRing
          share={cleared / queues.length}
          lit={lit}
          label={t('today.clearedOf', { done: cleared, total: queues.length })}
        >
          <span className="sv-figure text-3xl leading-none">
            {cleared}/{queues.length}
          </span>
          <span className="text-[13px]">{t('today.cleared')}</span>
        </ProgressRing>
      </div>
      <NextPost post={next} pending={list.isPending} />
    </section>
  );
}

function NextPost({ post, pending }: { post: AdminPost | undefined; pending: boolean }) {
  const { t, locale } = useI18n();
  if (pending) return <Bone className="h-12 w-full bg-base-content/10" />;
  if (!post) {
    return (
      <Link
        to={paths.calendar}
        className="flex min-h-12 items-center justify-between gap-3 rounded-lg"
      >
        <span>
          <span className="block text-[13px]">{t('today.next')}</span>
          <span className="font-medium">{t('today.noNext')}</span>
        </span>
        <ChevronRightIcon className="size-5 shrink-0" />
      </Link>
    );
  }
  const at = new Date(post.scheduledAt);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const day =
    localDay(at) === localDay(new Date())
      ? t('today.today')
      : localDay(at) === localDay(tomorrow)
        ? t('today.tomorrow')
        : new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(at);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(at);
  return (
    <Link to={paths.calendar} className="flex min-h-12 items-center gap-3 rounded-lg">
      {post.mediaType !== 'video' && (
        <img
          src={post.mediaUrl}
          alt=""
          className="size-12 shrink-0 rounded-lg bg-base-content/10 object-cover"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] tabular-nums">
          {t('today.next')}{' '}
          <span className="ml-1.5 inline-block first-letter:uppercase">{day}</span> {time}
        </span>
        <span className="block truncate font-medium">{post.caption}</span>
      </span>
      <ChevronRightIcon className="size-5 shrink-0" />
    </Link>
  );
}

/**
 * Køerne med dem, der venter, øverst. En tom kø glider ned under dem og bliver
 * stående med flueben og streg over, så man kan se, hvad der er klaret.
 */
function Waiting({ queues }: { queues: Queue[] }) {
  const { t } = useI18n();
  // Først når alle er hentet, så rækkerne ikke bytter plads flere gange.
  const known = queues.every((queue) => queue.count !== undefined);
  const sorted = known
    ? [...queues].sort((a, b) => Number(a.count === 0) - Number(b.count === 0))
    : queues;
  return (
    <Card title={t('today.queues')} className="flex flex-col">
      <ul className="-mx-2 flex flex-1 flex-col justify-between">
        {sorted.map(({ label, to, count }) => {
          const done = count === 0;
          return (
            <motion.li
              key={label}
              layout="position"
              transition={{ duration: duration.slow, ease: ease.out }}
              className="flex flex-1 border-line not-last:border-b"
            >
              <Link
                to={to}
                className="flex min-h-14 flex-1 items-center gap-3 rounded-lg px-2 text-[17px] transition-colors hover:bg-base-300"
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full transition-colors ${
                    done ? 'bg-accent text-accent-content' : 'border border-base-content/40'
                  }`}
                >
                  {done && <CheckIcon className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`sv-strike ${done ? 'text-(--muted)' : ''}`} data-done={done}>
                    {t(label)}
                  </span>
                </span>
                {count === undefined ? (
                  <Bone className="h-5 w-6" />
                ) : count === null ? (
                  <span className="sv-muted text-[15px]">{t('today.queueError')}</span>
                ) : done ? (
                  <span className="sr-only">{t('today.cleared')}</span>
                ) : (
                  <span className="sv-figure text-2xl">
                    <Roll value={count}>{String(count)}</Roll>
                  </span>
                )}
                <ChevronRightIcon className="size-4 shrink-0 text-(--muted)" />
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </Card>
  );
}

function useMetricsCard() {
  const { t, locale } = useI18n();
  const metrics = useAdminMetrics();
  const number = new Intl.NumberFormat(locale);
  return { t, locale, metrics, format: (n: number) => number.format(Math.round(n)) };
}

/** Kortets indhold, mens tallene hentes, og teksten, hvis de ikke kom. */
function Missing({ pending, height }: { pending: boolean; height: string }) {
  const { t } = useI18n();
  return pending ? (
    <div role="status">
      <span className="sr-only">{t('support.loading')}</span>
      <Bone className={`w-full ${height}`} />
    </div>
  ) : (
    <p className="sv-muted">{t('support.error')}</p>
  );
}

function Signups() {
  const { t, metrics, format } = useMetricsCard();
  const signups = metrics.data?.signups;
  return (
    <Card title={t('kpi.signups')} meta={t('overview.period')}>
      {signups ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Figure value={format(signups.total)} />
            <Delta now={signups.total} before={signups.previous} className="pb-0.5" />
          </div>
          <BarChart
            bars={signups.weekly.map((w) => ({
              label: String(w.week),
              tooltipLabel: t('chart.signupsWeek', { week: w.week }),
              value: w.count,
            }))}
            format={format}
            ariaLabel={t('chart.signups')}
            height={190}
          />
        </div>
      ) : (
        <Missing pending={metrics.isPending} height="h-72" />
      )}
    </Card>
  );
}

function Paying() {
  const { t, locale, metrics, format } = useMetricsCard();
  const data = metrics.data;
  const percent = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  return (
    <Card title={t('chart.funnel')}>
      {data ? (
        <div className="space-y-5">
          <Figure
            value={percent.format(
              data.signups.total ? (data.paying.total / data.signups.total) * 100 : 0,
            )}
            unit="%"
          />
          <Funnel
            format={format}
            steps={[
              { label: t('kpi.signups'), value: data.signups.total },
              { label: t('kpi.paying'), value: data.paying.total },
            ]}
          />
          <Delta now={data.paying.total} before={data.paying.previous} />
        </div>
      ) : (
        <Missing pending={metrics.isPending} height="h-44" />
      )}
    </Card>
  );
}

function Visitors() {
  const { t, metrics, format } = useMetricsCard();
  const data = metrics.data;
  return (
    <Card title={t('kpi.visitors')}>
      {!data ? (
        <Missing pending={metrics.isPending} height="h-44" />
      ) : data.visitors ? (
        <>
          <Figure value={format(data.visitors.total)} />
          <Delta now={data.visitors.total} before={data.visitors.previous} className="mt-3" />
        </>
      ) : (
        <p className="sv-muted">{t('kpi.visitorsMissing')}</p>
      )}
    </Card>
  );
}

// Mærket pr. status: godkendt er planlagt, udgivet er klaret.
const mark: Partial<Record<AdminPost['status'], string>> = {
  draft: 'border border-dashed border-base-content/40 text-(--muted)',
  approved: 'bg-base-300 text-base-content',
  published: 'bg-accent text-accent-content',
  failed: 'bg-error text-error-content',
};

function WeekPosts() {
  const { t, locale } = useI18n();
  const { monday, list } = useWeekPosts();
  const items = list.data?.items ?? [];
  const today = localDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    return day;
  });
  const inWeek = items.filter((post) =>
    days.some((day) => localDay(day) === localDay(new Date(post.scheduledAt))),
  );
  const done = (profile: AdminPost['profile']) =>
    inWeek.filter(
      (post) =>
        post.profile === profile && (post.status === 'approved' || post.status === 'published'),
    ).length;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });

  return (
    <Card title={t('today.weekPosts')} meta={t('social.week', { week: weekNumber(monday) })}>
      {list.data ? (
        <div className="space-y-5">
          <ol className="grid grid-cols-7 gap-1 sm:gap-2">
            {days.map((day) => (
              <li key={localDay(day)} className="min-w-0">
                <p
                  className={`rounded-lg py-1.5 text-center ${localDay(day) === today ? 'bg-base-300' : ''}`}
                  aria-current={localDay(day) === today ? 'date' : undefined}
                >
                  <span className="sv-muted block text-[13px]">
                    {weekday.format(day).replace('.', '')}
                  </span>
                  <span className="block text-lg font-bold tabular-nums">{day.getDate()}</span>
                </p>
                <ul className="mt-2 min-h-14 space-y-1">
                  {groupPosts(inWeek)
                    .filter(
                      (post) =>
                        localDay(new Date(post.scheduledAt)) === localDay(day) && mark[post.status],
                    )
                    .map((post) => (
                      <li
                        key={post.id}
                        title={post.caption}
                        className={`rounded-md py-1 text-center text-xs tabular-nums sm:text-[13px] ${mark[post.status]}`}
                      >
                        {time.format(new Date(post.scheduledAt))}
                        <span className="sr-only"> {t(`social.status.${post.status}`)}</span>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {PostProfileSchema.options.map((profile) => (
              <Goal
                key={profile}
                label={t(`social.profileName.${profile}`)}
                done={done(profile)}
                target={WEEKLY_POST_TARGET}
              />
            ))}
          </div>
        </div>
      ) : (
        <Missing pending={list.isPending} height="h-44" />
      )}
    </Card>
  );
}

function Goal({ label, done, target }: { label: string; done: number; target: number }) {
  const { t } = useI18n();
  return (
    <div>
      <p className="flex justify-between text-[15px]">
        <span>{label}</span>
        <span className="flex items-center gap-1.5 tabular-nums">
          {done >= target && <CheckIcon className="size-4" />}
          {t('social.goalOf', { done, target })}
        </span>
      </p>
      <Meter label={label} share={done / target} className="mt-2 h-1.5" fill="bg-accent" />
    </div>
  );
}
