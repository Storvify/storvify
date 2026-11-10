import { useAdminFeedback, useFeedbackThread, useMarkFeedbackRead } from '@storvify/api-client';
import {
  FeedbackTopicSchema,
  supportReplySubject,
  type AdminFeedback,
  type FeedbackStats,
  type FeedbackTopic,
} from '@storvify/shared';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { ReplyThread } from '../components/reply-thread';
import { StatTile } from '../components/stat-tile';
import { FilterChips, formatDateTime, LoadState, PageHeader, Pager, UnreadDot } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Feedback fra appens /feedback, hvor emne og tekst er påkrævet. Øverst tal og
// emner over al feedback; herunder listen med filter på emne. Filteret står i
// adressen, så det overlever genindlæsning og tilbage-knappen.
export function Feedback() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const topic = FeedbackTopicSchema.safeParse(params.get('topic')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminFeedback({ topic, offset });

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

          <FilterChips
            label={t('feedback.filterTopic')}
            value={topic}
            onChange={(value) => setFilter('topic', value)}
            options={[
              { value: undefined, label: t('feedback.allTopics') },
              ...FeedbackTopicSchema.options.map((value) => ({ value, label: t(`feedback.topic.${value}`) })),
            ]}
          />

          {list.data.items.length === 0 ? (
            <Card>
              <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                {t(topic ? 'feedback.emptyFilter' : 'feedback.empty')}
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

function Stats({ stats }: { stats: FeedbackStats }) {
  const { t } = useI18n();
  const maxTopic = Math.max(1, ...stats.topics.map((topic) => topic.count));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
      <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-1 xl:grid-cols-3">
        <StatTile label={t('feedback.total')} value={String(stats.total)} />
        <StatTile label={t('feedback.unread')} value={String(stats.unread)} />
        <StatTile label={t('feedback.mayContactCount')} value={String(stats.mayContact)} />
      </div>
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
  );
}

// Én feedback. Et klik folder den ud og markerer den som læst.
function FeedbackRow({ item }: { item: AdminFeedback }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const markRead = useMarkFeedbackRead();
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
          <span className="flex flex-wrap gap-1.5">
            {item.topics.map((topic: FeedbackTopic) => (
              <span key={topic} className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                {t(`feedback.topic.${topic}`)}
              </span>
            ))}
          </span>
          <span
            className={`block whitespace-pre-wrap break-words text-sm ${open ? '' : 'line-clamp-2'} ${
              item.message ? 'text-stone-700 dark:text-stone-200' : 'italic text-stone-400 dark:text-stone-500'
            }`}
          >
            {item.message ?? t('feedback.noMessage')}
          </span>
        </span>
        {unread && <UnreadDot />}
      </button>
      {open && item.mayContact && item.user.email && <FeedbackThread item={item} email={item.user.email} />}
    </li>
  );
}

// Tråden med brugeren om feedbacken. Første svar opretter den; svar fra
// brugeren lander også under Henvendelser.
function FeedbackThread({ item, email }: { item: AdminFeedback; email: string }) {
  const thread = useFeedbackThread(item.id);
  if (!thread.data) return null;
  return (
    <div className="-mt-1 px-4 pb-4 sm:px-5">
      <ReplyThread
        messages={thread.data.thread?.messages ?? []}
        target={thread.data.thread ? { thread: thread.data.thread.id } : { feedback: item.id }}
        to={email}
        defaultSubject={supportReplySubject(item.locale, 'feedback')}
      />
    </div>
  );
}
