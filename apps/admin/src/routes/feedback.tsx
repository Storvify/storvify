import { useAdminFeedback, useMarkFeedbackRead } from '@storvify/api-client';
import {
  FeedbackTopicSchema,
  type AdminFeedback,
  type FeedbackStats,
  type FeedbackTopic,
} from '@storvify/shared';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { MailIcon, moodIcons } from '../components/icons';
import { StatTile } from '../components/stat-tile';
import {
  FilterChips,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  selectClass,
  UnreadDot,
} from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

const ratings = [1, 2, 3, 4, 5] as const;
type Rating = (typeof ratings)[number];
// Fra rød til grøn, så fordelingen kan læses på et øjeblik. Teksten står altid ved siden af.
const ratingColor = ['text-rose-600', 'text-orange-500', 'text-amber-500', 'text-lime-600', 'text-emerald-600'];
const ratingBar = ['bg-rose-500', 'bg-orange-400', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'];

// Feedback fra appens /feedback. Øverst gennemsnit, fordeling og emner over al
// feedback; herunder listen med filter. Filteret står i adressen, så det
// overlever genindlæsning og tilbage-knappen.
export function Feedback() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const rating = parseRating(params.get('rating'));
  const topic = FeedbackTopicSchema.safeParse(params.get('topic')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminFeedback({ rating, topic, offset });

  const setFilter = (key: string, value: string | number | undefined) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === undefined || value === '' || value === 0) next.delete(key);
      else next.set(key, String(value));
      if (key !== 'offset') next.delete('offset');
      return next;
    });

  return (
    <div className="space-y-6">
      <PageHeader title={t('feedback.title')} lead={t('feedback.lead')} />
      <LoadState pending={list.isPending} error={list.error} />
      {list.data && (
        <>
          <Stats stats={list.data.stats} />

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterChips
              label={t('feedback.filterRating')}
              value={rating}
              onChange={(value) => setFilter('rating', value)}
              options={[
                { value: undefined, label: t('feedback.all') },
                ...ratings.map((value) => {
                  const Icon = moodIcons[value - 1]!;
                  return {
                    value,
                    label: (
                      <>
                        <Icon className="size-4" />
                        {t(`feedback.rating.${value}`)}
                      </>
                    ),
                  };
                }),
              ]}
            />
            <label className="shrink-0">
              <span className="sr-only">{t('feedback.filterTopic')}</span>
              <select className={selectClass} value={topic ?? ''} onChange={(event) => setFilter('topic', event.target.value)}>
                <option value="">{t('feedback.allTopics')}</option>
                {FeedbackTopicSchema.options.map((value) => (
                  <option key={value} value={value}>
                    {t(`feedback.topic.${value}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {list.data.items.length === 0 ? (
            <Card>
              <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                {t(rating || topic ? 'feedback.emptyFilter' : 'feedback.empty')}
              </p>
            </Card>
          ) : (
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/5 dark:divide-stone-800 dark:bg-stone-900 dark:ring-white/10">
              {list.data.items.map((item) => (
                <FeedbackRow key={item.id} item={item} />
              ))}
            </ul>
          )}
          <Pager offset={offset} total={list.data.total} onChange={(value) => setFilter('offset', value)} />
        </>
      )}
    </div>
  );
}

function parseRating(value: string | null) {
  const rating = Number(value);
  return ratings.find((r) => r === rating);
}

function Stats({ stats }: { stats: FeedbackStats }) {
  const { t, locale } = useI18n();
  const max = Math.max(1, ...stats.ratings);
  const maxTopic = Math.max(1, ...stats.topics.map((topic) => topic.count));
  const average =
    stats.average === null
      ? '–'
      : t('feedback.averageValue', {
          value: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(stats.average),
        });

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <StatTile label={t('feedback.average')} value={average} hint={t('feedback.total', { count: stats.total })} />
      <Card title={t('feedback.distribution')}>
        <ul className="space-y-2 text-sm">
          {ratings
            .slice()
            .reverse()
            .map((value) => {
              const Icon = moodIcons[value - 1]!;
              const amount = stats.ratings[value - 1] ?? 0;
              return (
                <li key={value} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3">
                  <span className="flex items-center gap-2 truncate text-stone-600 dark:text-stone-300">
                    <Icon className={`size-4 shrink-0 ${ratingColor[value - 1]}`} />
                    {t(`feedback.rating.${value}`)}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                    <span className={`block h-full rounded-full ${ratingBar[value - 1]}`} style={{ width: `${(amount / max) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums text-stone-500 dark:text-stone-400">{amount}</span>
                </li>
              );
            })}
        </ul>
      </Card>
      {/* Fylder hele rækken, indtil der er plads til tre kolonner. */}
      <div className="md:col-span-2 xl:col-span-1">
      <Card title={t('feedback.topics')}>
        {stats.topics.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">{t('feedback.noTopics')}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {stats.topics.map(({ topic, count }) => (
              <li key={topic} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3">
                <span className="truncate text-stone-600 dark:text-stone-300">{t(`feedback.topic.${topic}`)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                  <span className="block h-full rounded-full bg-blue-500" style={{ width: `${(count / maxTopic) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-stone-500 dark:text-stone-400">{count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </div>
    </div>
  );
}

// Én feedback. Et klik folder den ud og markerer den som læst.
function FeedbackRow({ item }: { item: AdminFeedback }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const markRead = useMarkFeedbackRead();
  const rating = item.rating as Rating;
  const Icon = moodIcons[rating - 1]!;
  const unread = item.readAt === null && !markRead.isSuccess;
  const who = item.user.name ?? item.user.email ?? t('feedback.unknownUser');

  const toggle = () => {
    setOpen(!open);
    if (!open && item.readAt === null && markRead.isIdle) markRead.mutate(item.id);
  };

  return (
    <li>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-4 py-4 text-left hover:bg-stone-50 sm:px-5 dark:hover:bg-stone-800/40"
      >
        <span className={`mt-0.5 flex shrink-0 flex-col items-center gap-1 ${ratingColor[item.rating - 1]}`}>
          <Icon className="size-6" />
          <span className="sr-only">{t(`feedback.rating.${rating}`)}</span>
        </span>
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className={unread ? 'font-semibold' : 'font-medium'}>{who}</span>
            <span className="text-stone-400 dark:text-stone-500">{formatDateTime(item.createdAt, locale)}</span>
            {item.mayContact && (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                {t('feedback.mayContact')}
              </span>
            )}
          </span>
          <span
            className={`block whitespace-pre-wrap break-words text-sm ${open ? '' : 'line-clamp-2'} ${
              item.message ? 'text-stone-700 dark:text-stone-200' : 'italic text-stone-400 dark:text-stone-500'
            }`}
          >
            {item.message ?? t('feedback.noMessage')}
          </span>
          {item.topics.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {item.topics.map((topic: FeedbackTopic) => (
                <span key={topic} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                  {t(`feedback.topic.${topic}`)}
                </span>
              ))}
            </span>
          )}
        </span>
        {unread && <UnreadDot />}
      </button>
      {open && item.mayContact && item.user.email && (
        <div className="-mt-1 px-4 pb-4 pl-[3.25rem] sm:px-5 sm:pl-14">
          <a
            href={`mailto:${item.user.email}`}
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-stone-200 hover:bg-stone-100 dark:ring-stone-700 dark:hover:bg-stone-800"
          >
            <MailIcon className="size-4" />
            {t('feedback.writeTo')}
          </a>
        </div>
      )}
    </li>
  );
}
