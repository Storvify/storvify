import { ApiError, useAdminThread, useAdminThreads, useUpdateThread } from '@storvify/api-client';
import { ContactStatusSchema, ContactTopicSchema, type AdminThread, type ContactStatus } from '@storvify/shared';
import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { CheckIcon, ChevronLeftIcon, LockIcon, UndoIcon } from '../components/icons';
import { ReplyThread } from '../components/reply-thread';
import {
  FilterChips,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  selectClass,
  badgeClass,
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

function statusOf(item: AdminThread): ContactStatus {
  if (item.closedAt) return 'closed';
  if (item.handledAt) return 'handled';
  return item.readAt ? 'read' : 'new';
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

// Tråde med kunder: henvendelser fra appens /contact, svar på feedback og mails
// til support@. Nyeste besked øverst. Listen til venstre og den valgte til
// højre fra lg og op; på mindre skærme enten listen eller den valgte. Filteret
// står i adressen og følger med, når man åbner en tråd og går tilbage.
export function ContactRequests() {
  const { t } = useI18n();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const status = ContactStatusSchema.safeParse(params.get('status')).data;
  const topic = ContactTopicSchema.safeParse(params.get('topic')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminThreads({ status, topic, offset });
  const search = params.toString() ? `?${params}` : '';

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
      <div className={id ? 'hidden lg:block' : undefined}>
        <PageHeader title={t('contact.title')} lead={t('contact.lead')} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <section className={`min-w-0 space-y-4 ${id ? 'hidden lg:block' : ''}`}>
          <FilterChips
            label={t('contact.filterStatus')}
            value={status}
            onChange={(value) => setFilter('status', value)}
            options={[
              { value: undefined, label: t('contact.status.all') },
              ...ContactStatusSchema.options.map((value) => ({ value, label: t(`contact.status.${value}`) })),
            ]}
          />
          <label className="block">
            <span className="sr-only">{t('contact.filterTopic')}</span>
            <select className={selectClass} value={topic ?? ''} onChange={(event) => setFilter('topic', event.target.value)}>
              <option value="">{t('contact.allTopics')}</option>
              {ContactTopicSchema.options.map((value) => (
                <option key={value} value={value}>
                  {t(`contact.topic.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <LoadState pending={list.isPending} error={list.error} />
          {list.data &&
            (list.data.items.length === 0 ? (
              <Card>
                <p className="sv-muted py-6 text-center">
                  {t(status || topic ? 'contact.emptyFilter' : 'contact.empty')}
                </p>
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

        <section className={`min-w-0 ${id ? '' : 'hidden lg:block'}`}>
          {id ? (
            <Detail key={id} id={id} search={search} />
          ) : (
            <Card>
              <p className="sv-muted py-10 text-center">{t('contact.select')}</p>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}

function ListRow({ item, selected, search }: { item: AdminThread; selected: boolean; search: string }) {
  const { t, locale } = useI18n();
  const status = statusOf(item);
  return (
    <li>
      <Link
        to={`/contact-requests/${item.id}${search}`}
        aria-current={selected ? 'page' : undefined}
        className="flex items-start gap-3 px-4 py-4 hover:bg-base-300/50 aria-[current=page]:bg-base-300 aria-[current=page]:shadow-[inset_4px_0_0_var(--color-secondary)] sm:px-5"
      >
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`truncate text-[15px] ${status === 'new' ? 'font-bold' : 'font-medium'}`}>
              <span className="sv-muted font-medium tabular-nums">#{item.number}</span>{' '}
              {item.customerName ?? item.customerEmail}
            </span>
            <span className="sv-muted shrink-0 text-[13px]">{formatDateTime(item.lastMessageAt, locale)}</span>
          </span>
          <span className={`line-clamp-2 block break-words text-[15px] leading-normal ${status === 'new' ? '' : 'sv-muted'}`}>{item.preview}</span>
          <span className="flex flex-wrap gap-1.5">
            <OriginBadge item={item} />
            <span className={`${badgeClass} ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          </span>
        </span>
        {status === 'new' && <UnreadDot />}
      </Link>
    </li>
  );
}

// Den valgte tråd. Den markeres som læst, når den åbnes.
function Detail({ id, search }: { id: string; search: string }) {
  const { t, locale } = useI18n();
  const query = useAdminThread(id);
  const update = useUpdateThread();
  const item = query.data;
  const unread = item?.readAt === null;
  const { mutate } = update;

  useEffect(() => {
    if (unread) mutate({ id, input: { read: true } });
  }, [unread, id, mutate]);

  const back = (
    <Link
      to={`/contact-requests${search}`}
      className="btn btn-ghost -ml-3 lg:hidden"
    >
      <ChevronLeftIcon className="size-4" />
      {t('contact.back')}
    </Link>
  );

  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="space-y-3">
        {back}
        <Card>
          <p className="text-sm">{t('contact.notFound')}</p>
        </Card>
      </div>
    );
  }
  if (!item) {
    return (
      <div className="space-y-3">
        {back}
        <LoadState pending={query.isPending} error={query.error} />
      </div>
    );
  }

  const status = statusOf(item);
  const handled = status === 'handled';
  const closed = item.closedAt !== null;

  return (
    <div className="space-y-3">
      {back}
      <article className="space-y-6 rounded-box border border-base-300 bg-base-200 p-5 sm:p-8">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <OriginBadge item={item} />
            <span className={`${badgeClass} ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          </div>
          <h2 className="text-2xl font-bold leading-tight">
            <span className="sv-muted font-medium tabular-nums">#{item.number}</span>{' '}
            {item.subject || t('contact.noSubject')}
          </h2>
          <p className="break-all">
            {item.customerName && <span className="font-bold">{item.customerName} · </span>}
            <span className="sv-muted">{item.customerEmail}</span>
          </p>
          <p className="sv-muted text-sm">
            {t('contact.received', { date: formatDateTime(item.createdAt, locale) })}
            {item.locale && ` · ${t('contact.language', { language: t(`support.locale.${item.locale}`).toLowerCase() })}`}
          </p>
        </header>
        <div className="border-t border-base-300 pt-6">
          <ReplyThread
            messages={item.messages}
            target={{ thread: item.id }}
            to={item.customerEmail}
            defaultSubject={replySubject(item)}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-base-300 pt-6">
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => update.mutate({ id, input: { handled: !handled } })}
            className="btn btn-outline flex-1 sm:flex-none"
          >
            {handled ? <UndoIcon className="size-4" /> : <CheckIcon className="size-4" />}
            {t(handled ? 'contact.markUnhandled' : 'contact.markHandled')}
          </button>
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => update.mutate({ id, input: { closed: !closed } })}
            className="btn flex-1 border-base-300 bg-transparent sm:flex-none"
          >
            {closed ? <UndoIcon className="size-4" /> : <LockIcon className="size-4" />}
            {t(closed ? 'contact.reopen' : 'contact.close')}
          </button>
        </div>
      </article>
    </div>
  );
}
