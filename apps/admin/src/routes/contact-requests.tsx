import { ApiError, useAdminThread, useAdminThreads, useUpdateThread } from '@storvify/api-client';
import { ContactStatusSchema, ContactTopicSchema, type AdminThread, type ContactStatus } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ChevronLeftIcon,
  InboxIcon,
  LockIcon,
  MailIcon,
  PanelCloseIcon,
  PanelOpenIcon,
  UndoIcon,
} from '../components/icons';
import { MessageList, ReplyComposer } from '../components/reply-thread';
import { ConversationSkeleton, RowsSkeleton } from '../components/skeleton';
import {
  badgeClass,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  selectClass,
  UnreadDot,
} from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Status vises med flade og tekst, ikke statusfarver, som designsystemet ikke har endnu.
const statusBadge: Record<ContactStatus, string> = {
  new: 'bg-secondary font-medium text-secondary-content',
  read: 'bg-base-300',
  handled: 'bg-primary text-primary-content',
  closed: 'border border-dashed border-base-content',
};

// Samme regel som api'ens filter: lukket vinder over ulæst, der vinder over
// besvaret. Besvaret sættes af et sendt svar, aldrig i hånden.
function statusOf(item: AdminThread): ContactStatus {
  if (item.closedAt) return 'closed';
  if (!item.readAt) return 'new';
  return item.handledAt ? 'handled' : 'read';
}

// Emnet, editoren foreslår: henvendelsens eget ("Din henvendelse #1042"), ellers "Re: <emne>".
function replySubject(item: AdminThread): string {
  if (item.origin === 'contact' || /^re:/i.test(item.subject)) return item.subject;
  return `Re: ${item.subject}`.trim();
}

/** Emnet fra "Skriv til os", ellers hvor tråden startede (feedback eller mail). */
function OriginBadge({ item }: { item: AdminThread }) {
  const { t } = useI18n();
  return (
    <span className={`${badgeClass} bg-base-100`}>
      {item.topic ? t(`contact.topic.${item.topic}`) : t(`contact.origin.${item.origin}`)}
    </span>
  );
}

// "Kun samtalen" huskes i browseren, så valget holder mellem sagerne.
const FULL_KEY = 'storvify-admin-contact-full';

function useConversationOnly() {
  const [full, setFull] = useState(() => {
    try {
      return localStorage.getItem(FULL_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setFull(!full);
    try {
      localStorage.setItem(FULL_KEY, full ? '0' : '1');
    } catch {
      // Valget gælder så kun, til siden genindlæses.
    }
  };
  return [full, toggle] as const;
}

// Tråde med kunder: henvendelser fra appens /contact, svar på feedback og mails
// til support@. Fra xl står listen og den valgte samtale side om side, og
// samtalen kan vises alene. Under xl er det enten listen eller samtalen. En
// åben samtale fylder skærmens højde, så beskederne ruller for sig selv og
// svarfeltet står i bunden. Filteret står i adressen og følger med, når man
// åbner en tråd og går tilbage.
export function ContactRequests() {
  const { t } = useI18n();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [full, toggleFull] = useConversationOnly();
  const status = ContactStatusSchema.safeParse(params.get('status')).data;
  const topic = ContactTopicSchema.safeParse(params.get('topic')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminThreads({ status, topic, offset });
  const search = params.toString() ? `?${params}` : '';
  const split = !(id && full);

  const setFilter = (key: string, value: string | number | undefined) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === undefined || value === '' || value === 0) next.delete(key);
      else next.set(key, String(value));
      if (key !== 'offset') next.delete('offset');
      return next;
    });

  return (
    <div
      className={`grid gap-6 ${id ? 'h-[calc(100dvh-10rem)] min-h-[28rem]' : ''} xl:h-[calc(100dvh-10rem)] xl:min-h-[28rem] ${
        split ? 'xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]' : ''
      }`}
    >
      <section
        className={`min-h-0 min-w-0 flex-col gap-4 xl:overflow-y-auto xl:pr-1 ${id ? 'hidden' : 'flex'} ${split ? 'xl:flex' : ''}`}
      >
        <PageHeader title={t('contact.title')} />
        {/* Ét filter: status eller emne. Et valg i den ene gruppe nulstiller den anden. */}
        <label className="block">
          <span className="sr-only">{t('contact.filter')}</span>
          <select
            className={selectClass}
            value={status ? `status:${status}` : topic ? `topic:${topic}` : ''}
            onChange={(event) => {
              const [key, value] = event.target.value.split(':');
              setParams((current) => {
                const next = new URLSearchParams(current);
                next.delete('status');
                next.delete('topic');
                next.delete('offset');
                if (key && value) next.set(key, value);
                return next;
              });
            }}
          >
            <option value="">{t('contact.status.all')}</option>
            <optgroup label={t('contact.filterStatus')}>
              {ContactStatusSchema.options.map((value) => (
                <option key={value} value={`status:${value}`}>
                  {t(`contact.status.${value}`)}
                </option>
              ))}
            </optgroup>
            <optgroup label={t('contact.filterTopic')}>
              {ContactTopicSchema.options.map((value) => (
                <option key={value} value={`topic:${value}`}>
                  {t(`contact.topic.${value}`)}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
        {list.data &&
          (list.data.items.length === 0 ? (
            <Card>
              <p className="sv-muted py-6 text-center">{t(status || topic ? 'contact.emptyFilter' : 'contact.empty')}</p>
            </Card>
          ) : (
            <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200">
              {list.data.items.map((item) => (
                <ListRow key={item.id} item={item} selected={item.id === id} search={search} />
              ))}
            </ul>
          ))}
        {list.data && <Pager offset={offset} total={list.data.total} onChange={(value) => setFilter('offset', value)} />}
      </section>

      <section className={`min-h-0 min-w-0 flex-col ${id ? 'flex' : 'hidden xl:flex'}`}>
        {id ? (
          <Detail key={id} id={id} search={search} full={full} onToggleFull={toggleFull} />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-box border border-dashed border-base-300 p-10 text-center">
            <InboxIcon className="size-8 opacity-70" />
            <p className="sv-muted">{t('contact.select')}</p>
          </div>
        )}
      </section>
    </div>
  );
}

// Kort tid i listen: klokken i dag, ellers dag og måned (og år, hvis det ikke er i år).
function shortTime(iso: string, locale: string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
  }
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date);
}

function ListRow({ item, selected, search }: { item: AdminThread; selected: boolean; search: string }) {
  const { t, locale } = useI18n();
  const status = statusOf(item);
  const isNew = status === 'new';
  return (
    <li>
      <Link
        to={`/contact-requests/${item.id}${search}`}
        aria-current={selected ? 'page' : undefined}
        className="flex items-start gap-3 px-4 py-4 hover:bg-base-300/50 aria-[current=page]:bg-base-300 aria-[current=page]:shadow-[inset_4px_0_0_var(--color-secondary)] sm:px-5"
      >
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`truncate text-[15px] ${isNew ? 'font-bold' : 'font-medium'}`}>
              <span className="sv-muted font-medium tabular-nums">#{item.number}</span>{' '}
              {item.customerName ?? item.customerEmail}
            </span>
            <time dateTime={item.lastMessageAt} className="sv-muted shrink-0 text-[13px] tabular-nums">
              {shortTime(item.lastMessageAt, locale)}
            </time>
          </span>
          <span className={`line-clamp-2 block break-words text-[15px] leading-normal ${isNew ? '' : 'sv-muted'}`}>
            {item.preview}
          </span>
          <span className="flex flex-wrap gap-1.5 pt-0.5">
            <OriginBadge item={item} />
            <span className={`${badgeClass} ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          </span>
        </span>
        {isNew && <UnreadDot />}
      </Link>
    </li>
  );
}

// Den valgte tråd. Den markeres som læst, når den åbnes, men kun én gang, så
// "Markér som ulæst" holder. Derefter går man tilbage til listen. Toppen med handlinger
// og svarfeltet i bunden står fast; beskederne ruller imellem dem.
function Detail({
  id,
  search,
  full,
  onToggleFull,
}: {
  id: string;
  search: string;
  full: boolean;
  onToggleFull: () => void;
}) {
  const { t, locale } = useI18n();
  const query = useAdminThread(id);
  const update = useUpdateThread();
  const item = query.data;
  const navigate = useNavigate();
  const unread = item?.readAt === null;
  const { mutate } = update;
  const markedRead = useRef(false);

  useEffect(() => {
    if (!unread || markedRead.current) return;
    markedRead.current = true;
    mutate({ id, input: { read: true } });
  }, [unread, id, mutate]);

  const markUnread = () =>
    update.mutate({ id, input: { read: false } }, { onSuccess: () => navigate(`/contact-requests${search}`) });

  const back = (
    <Link to={`/contact-requests${search}`} className="btn btn-ghost btn-sm -ml-2 xl:hidden">
      <ChevronLeftIcon className="size-4" />
      {t('contact.back')}
    </Link>
  );

  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="space-y-3">
        {back}
        <Card>
          <p>{t('contact.notFound')}</p>
        </Card>
      </div>
    );
  }
  if (!item) {
    if (query.isPending) return <ConversationSkeleton />;
    return (
      <div className="space-y-3">
        {back}
        <LoadState pending={false} error={query.error} skeleton={null} />
      </div>
    );
  }

  const status = statusOf(item);
  const closed = item.closedAt !== null;

  return (
    <article className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-box border border-base-300 bg-base-200">
      <header className="shrink-0 space-y-3 border-b border-base-300 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {back}
          <button
            type="button"
            onClick={onToggleFull}
            aria-pressed={full}
            aria-label={t(full ? 'contact.showList' : 'contact.conversationOnly')}
            title={t(full ? 'contact.showList' : 'contact.conversationOnly')}
            className="btn btn-ghost btn-sm btn-square -ml-1 hidden xl:inline-flex"
          >
            {full ? <PanelOpenIcon className="size-[18px]" /> : <PanelCloseIcon className="size-[18px]" />}
          </button>
          <OriginBadge item={item} />
          <span className={`${badgeClass} ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" disabled={update.isPending} onClick={markUnread} className="btn btn-outline btn-sm">
              <MailIcon className="size-4" />
              {t('contact.markUnread')}
            </button>
            <button
              type="button"
              disabled={update.isPending}
              onClick={() => update.mutate({ id, input: { closed: !closed } })}
              className="btn btn-sm border-base-300 bg-transparent"
            >
              {closed ? <UndoIcon className="size-4" /> : <LockIcon className="size-4" />}
              {t(closed ? 'contact.reopen' : 'contact.close')}
            </button>
          </div>
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold leading-tight sm:text-2xl">
            <span className="sv-muted font-medium tabular-nums">#{item.number}</span>{' '}
            {item.subject || t('contact.noSubject')}
          </h2>
          <p className="break-all text-[15px]">
            {item.customerName && <span className="font-bold">{item.customerName} · </span>}
            <span className="sv-muted">{item.customerEmail}</span>
            {item.userId && (
              <>
                {' · '}
                <Link to={`/users/${item.userId}`} className="font-medium underline underline-offset-2">
                  {t('contact.openUser')}
                </Link>
              </>
            )}
          </p>
          <p className="sv-muted text-sm">
            {t('contact.received', { date: formatDateTime(item.createdAt, locale) })}
            {item.locale && ` · ${t('contact.language', { language: t(`support.locale.${item.locale}`).toLowerCase() })}`}
          </p>
        </div>
      </header>

      <MessageList messages={item.messages} className="min-h-0 flex-1 px-4 py-5 sm:px-6" />

      <div className="shrink-0 border-t border-base-300 p-3 sm:p-4">
        <ReplyComposer target={{ thread: item.id }} to={item.customerEmail} defaultSubject={replySubject(item)} />
      </div>
    </article>
  );
}
