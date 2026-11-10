import { ApiError, useAdminContactRequest, useAdminContactRequests, useUpdateContactRequest } from '@storvify/api-client';
import {
  ContactStatusSchema,
  ContactTopicSchema,
  supportReplySubject,
  type AdminContactRequest,
  type ContactStatus,
} from '@storvify/shared';
import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { CheckIcon, ChevronLeftIcon, UndoIcon } from '../components/icons';
import { ReplyThread } from '../components/reply-thread';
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

const statusBadge: Record<ContactStatus, string> = {
  new: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  read: 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300',
  handled: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
};

function statusOf(item: AdminContactRequest): ContactStatus {
  if (item.handledAt) return 'handled';
  return item.readAt ? 'read' : 'new';
}

// Henvendelser fra appens /contact. Listen til venstre og den valgte til højre
// fra lg og op; på mindre skærme enten listen eller den valgte. Filteret står i
// adressen og følger med, når man åbner en henvendelse og går tilbage.
export function ContactRequests() {
  const { t } = useI18n();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const status = ContactStatusSchema.safeParse(params.get('status')).data;
  const topic = ContactTopicSchema.safeParse(params.get('topic')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminContactRequests({ status, topic, offset });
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
                <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                  {t(status || topic ? 'contact.emptyFilter' : 'contact.empty')}
                </p>
              </Card>
            ) : (
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/5 dark:divide-stone-800 dark:bg-stone-900 dark:ring-white/10">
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
              <p className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">{t('contact.select')}</p>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}

function ListRow({ item, selected, search }: { item: AdminContactRequest; selected: boolean; search: string }) {
  const { t, locale } = useI18n();
  const status = statusOf(item);
  return (
    <li>
      <Link
        to={`/contact-requests/${item.id}${search}`}
        aria-current={selected ? 'page' : undefined}
        className="flex items-start gap-3 px-4 py-3.5 hover:bg-stone-50 aria-[current=page]:bg-stone-100 aria-[current=page]:shadow-[inset_3px_0_0_var(--color-stone-900)] dark:hover:bg-stone-800/40 dark:aria-[current=page]:bg-stone-800 dark:aria-[current=page]:shadow-[inset_3px_0_0_var(--color-stone-100)]"
      >
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className={`truncate text-sm ${status === 'new' ? 'font-semibold' : 'font-medium'}`}>
              <span className="tabular-nums text-stone-400 dark:text-stone-500">#{item.number}</span> {item.name}
            </span>
            <span className="shrink-0 text-xs text-stone-400 dark:text-stone-500">{formatDateTime(item.createdAt, locale)}</span>
          </span>
          <span className="line-clamp-2 block break-words text-sm text-stone-600 dark:text-stone-300">{item.message}</span>
          <span className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {t(`contact.topic.${item.topic}`)}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          </span>
        </span>
        {status === 'new' && <UnreadDot />}
      </Link>
    </li>
  );
}

// Den valgte henvendelse. Den markeres som læst, når den åbnes.
function Detail({ id, search }: { id: string; search: string }) {
  const { t, locale } = useI18n();
  const query = useAdminContactRequest(id);
  const update = useUpdateContactRequest();
  const item = query.data;
  const unread = item?.readAt === null;
  const { mutate } = update;

  useEffect(() => {
    if (unread) mutate({ id, input: { read: true } });
  }, [unread, id, mutate]);

  const back = (
    <Link
      to={`/contact-requests${search}`}
      className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100 lg:hidden dark:text-stone-300 dark:hover:bg-stone-800"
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

  return (
    <div className="space-y-3">
      {back}
      <article className="space-y-5 rounded-2xl bg-white p-5 ring-1 ring-stone-900/5 sm:p-6 dark:bg-stone-900 dark:ring-white/10">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              {t(`contact.topic.${item.topic}`)}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs ${statusBadge[status]}`}>{t(`contact.status.${status}`)}</span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight">
            <span className="tabular-nums text-stone-400 dark:text-stone-500">#{item.number}</span> {item.name}
          </h2>
          <p className="break-all text-sm">
            <a href={`mailto:${item.email}`} className="text-stone-600 underline-offset-2 hover:underline dark:text-stone-300">
              {item.email}
            </a>
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t('contact.received', { date: formatDateTime(item.createdAt, locale) })} ·{' '}
            {t('contact.language', { language: t(`support.locale.${item.locale}`).toLowerCase() })}
          </p>
        </header>
        <p className="whitespace-pre-wrap break-words border-t border-stone-100 pt-5 text-[15px] leading-relaxed dark:border-stone-800">
          {item.message}
        </p>
        <div className="border-t border-stone-100 pt-5 dark:border-stone-800">
          <ReplyThread
            target="contact"
            id={item.id}
            to={item.email}
            defaultSubject={supportReplySubject(item.locale, 'contact', item.number)}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-5 dark:border-stone-800">
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => update.mutate({ id, input: { handled: !handled } })}
            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ring-1 sm:flex-none ring-stone-200 hover:bg-stone-100 disabled:opacity-50 dark:ring-stone-700 dark:hover:bg-stone-800"
          >
            {handled ? <UndoIcon className="size-4" /> : <CheckIcon className="size-4" />}
            {t(handled ? 'contact.markUnhandled' : 'contact.markHandled')}
          </button>
        </div>
      </article>
    </div>
  );
}
