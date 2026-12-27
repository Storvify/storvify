import {
  useAdminFeedback,
  useArchiveFeedback,
  useFeedbackThread,
  useMarkFeedbackRead,
} from '@storvify/api-client';
import {
  FeedbackTopicSchema,
  supportReplySubject,
  type AdminFeedback,
  type FeedbackStats,
  type FeedbackTopic,
} from '@storvify/shared';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { ArchiveIcon, RestoreIcon } from '../components/icons';
import { Meter } from '../components/meter';
import { ReplyThread } from '../components/reply-thread';
import { FeedbackSkeleton } from '../components/skeleton';
import {
  badgeClass,
  FilterChips,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  UnreadDot,
} from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';

// Feedback fra appens /feedback, hvor emne og tekst er påkrævet. Øverst tal og
// emner over al feedback; herunder listen med filter på emne. Filteret står i
// adressen, så det overlever genindlæsning og tilbage-knappen.
export function Feedback() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const topic = FeedbackTopicSchema.safeParse(params.get('topic')).data;
  const archived = params.get('archived') === 'true';
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminFeedback({ topic, archived: archived || undefined, offset });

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
      <LoadState pending={list.isPending} error={list.error} skeleton={<FeedbackSkeleton />} />
      {list.data && (
        <>
          <Stats stats={list.data.stats} />

          {/* Et emne eller Arkiveret. Arkiveret feedback står kun under Arkiveret. */}
          <FilterChips
            label={t('feedback.filterTopic')}
            value={archived ? 'archived' : topic}
            onChange={(value) =>
              setParams(() => {
                const next = new URLSearchParams();
                if (value === 'archived') next.set('archived', 'true');
                else if (value) next.set('topic', value);
                return next;
              })
            }
            options={[
              { value: undefined, label: t('feedback.allTopics') },
              ...FeedbackTopicSchema.options.map((value) => ({
                value,
                label: t(`feedback.topic.${value}`),
              })),
              { value: 'archived' as const, label: t('feedback.archived') },
            ]}
          />

          {list.data.items.length === 0 ? (
            <Card>
              <p className="sv-muted py-6 text-center">
                {t(
                  archived
                    ? 'feedback.emptyArchived'
                    : topic
                      ? 'feedback.emptyFilter'
                      : 'feedback.empty',
                )}
              </p>
            </Card>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-box border border-line bg-base-200">
              {list.data.items.map((item) => (
                <FeedbackRow key={item.id} item={item} />
              ))}
            </ul>
          )}
          <Pager
            offset={offset}
            total={list.data.total}
            onChange={(value) => setFilter('offset', value)}
          />
        </>
      )}
    </div>
  );
}

function Stats({ stats }: { stats: FeedbackStats }) {
  const { t } = useI18n();
  const maxTopic = Math.max(1, ...stats.topics.map((topic) => topic.count));

  return (
    <div className="space-y-4">
      {/* Tre lave tal i en række, så de ikke strækkes ud til emnernes højde. */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Count value={stats.total} label={t('feedback.total')} />
        <Count value={stats.unread} label={t('feedback.unread')} dot={stats.unread > 0} />
        <Count value={stats.mayContact} label={t('feedback.mayContactCount')} />
      </div>
      <Card title={t('feedback.topics')}>
        {stats.topics.length === 0 ? (
          <p className="sv-muted">{t('feedback.noTopics')}</p>
        ) : (
          <ul className="grid gap-x-12 gap-y-3 text-[15px] lg:grid-cols-2">
            {stats.topics.map(({ topic, count }, i) => (
              <li key={topic} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3">
                <span className="truncate">{t(`feedback.topic.${topic}`)}</span>
                <Meter share={count / maxTopic} index={i} className="h-2.5" />
                <span className="text-right tabular-nums">{count}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// Et tal med forklaring under feedbackens overskrift. Ulæste får en koral prik.
function Count({ value, label, dot = false }: { value: number; label: string; dot?: boolean }) {
  return (
    <div className="flex items-baseline gap-3 rounded-box border border-line bg-base-200 px-6 py-5">
      <span className="text-4xl font-bold leading-none tabular-nums">{value}</span>
      <span className="sv-muted inline-flex items-center gap-2">
        {label}
        {dot && <span aria-hidden className="size-2.5 rounded-full bg-secondary" />}
      </span>
    </div>
  );
}

// Én feedback. Et klik folder den ud og markerer den som læst.
function FeedbackRow({ item }: { item: AdminFeedback }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const markRead = useMarkFeedbackRead();
  const unread = item.readAt === null && !markRead.isSuccess;
  const who = item.user
    ? (item.user.name ?? item.user.email ?? t('feedback.unknownUser'))
    : t('feedback.fromMail');

  const toggle = () => {
    setOpen(!open);
    if (!open && item.readAt === null && markRead.isIdle) markRead.mutate(item.id);
  };

  return (
    <li className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 py-5 pl-4 pr-14 text-left hover:bg-base-300/50 sm:pl-6 sm:pr-16"
      >
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px]">
            <span className={unread ? 'font-bold' : 'font-medium'}>{who}</span>
            <span className="sv-muted text-sm">{formatDateTime(item.createdAt, locale)}</span>
            {item.mayContact && (
              <span className={`${badgeClass} bg-primary text-primary-content`}>
                {t('feedback.mayContact')}
              </span>
            )}
            {item.source && (
              <span className={`${badgeClass} bg-primary/15`}>
                {t('feedback.fromThread', { number: item.source.threadNumber })}
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-1.5">
            {item.topics.map((topic: FeedbackTopic) => (
              <span key={topic} className={`${badgeClass} bg-base-300`}>
                {t(`feedback.topic.${topic}`)}
              </span>
            ))}
          </span>
          <span
            className={`block whitespace-pre-wrap break-words text-base leading-relaxed ${open ? '' : 'line-clamp-2'} ${
              item.message ? '' : 'sv-muted italic'
            }`}
          >
            {item.message ?? t('feedback.noMessage')}
          </span>
        </span>
        {unread && <UnreadDot />}
      </button>
      <ArchiveButton item={item} />
      {open && item.mayContact && item.user?.email && <FeedbackThread item={item} />}
      {open && item.source && (
        <p className="-mt-1 px-4 pb-5 sm:px-6">
          <Link
            to={paths.contactRequest(item.source.threadId)}
            className="text-sm font-medium underline underline-offset-4 hover:opacity-80"
          >
            {t('feedback.openThread', { number: item.source.threadNumber })}
          </Link>
        </p>
      )}
    </li>
  );
}

// Ikonet oppe i højre hjørne: arkivér, eller hent frem under Arkiveret.
function ArchiveButton({ item }: { item: AdminFeedback }) {
  const { t } = useI18n();
  const archive = useArchiveFeedback();
  const archived = item.archivedAt !== null;
  const label = t(archived ? 'feedback.restore' : 'feedback.archive');
  return (
    <span className="tooltip tooltip-left absolute right-2 top-3 sm:right-4" data-tip={label}>
      <button
        type="button"
        aria-label={label}
        disabled={archive.isPending}
        onClick={() => archive.mutate({ id: item.id, archived: !archived })}
        className="btn btn-circle btn-ghost btn-sm"
      >
        {archived ? (
          <RestoreIcon className="size-[18px]" />
        ) : (
          <ArchiveIcon className="size-[18px]" />
        )}
      </button>
    </span>
  );
}

// Tråden med brugeren om feedbacken. Første svar opretter den; svar fra
// brugeren lander også under Henvendelser.
function FeedbackThread({ item }: { item: AdminFeedback }) {
  const thread = useFeedbackThread(item.id);
  if (!thread.data) return null;
  return (
    <div className="-mt-1 px-4 pb-5 sm:px-6">
      <ReplyThread
        messages={thread.data.thread?.messages ?? []}
        target={thread.data.thread ? { thread: thread.data.thread.id } : { feedback: item.id }}
        defaultSubject={supportReplySubject(item.locale, 'feedback')}
      />
    </div>
  );
}
