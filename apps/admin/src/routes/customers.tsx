import { ApiError, useAdminCustomer, useAdminCustomers } from '@storvify/api-client';
import {
  AdminCustomerKindSchema,
  formatOrderNumber,
  type AdminCustomer,
  type AdminCustomerDetail,
} from '@storvify/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  Facts,
  formatDate,
  formatMoney,
  GiftStatusBadge,
  IssueGiftPanel,
} from '../components/customer-parts';
import { ChevronLeftIcon, PlusIcon, SearchIcon } from '../components/icons';
import {
  badgeClass,
  FilterChips,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
} from '../components/support-parts';
import { RowsSkeleton } from '../components/skeleton';
import { useI18n } from '../i18n/i18n';

function spentText(customer: AdminCustomer, locale: string): string {
  return customer.spent.map((s) => formatMoney(s.amount, s.currency, locale)).join(' + ') || '–';
}

/** Søgefelt, der først søger, når man trykker Enter eller på knappen. */
export function SearchBox({
  value,
  label,
  onSearch,
}: {
  value: string;
  label: string;
  onSearch: (q: string) => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(value);
  function submit(event: FormEvent) {
    event.preventDefault();
    onSearch(text.trim());
  }
  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <label className="input w-full sm:max-w-md">
        <SearchIcon className="size-4 opacity-60" />
        <span className="sr-only">{label}</span>
        <input
          type="search"
          value={text}
          placeholder={label}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <button type="submit" className="btn btn-outline">
        {t('customers.search')}
      </button>
    </form>
  );
}

// Kunder (#86): alle med en profil, nyeste først. Søgning og filter står i
// adressen, så de overlever genindlæsning og tilbage-knappen.
export function Customers() {
  const { t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const kind = AdminCustomerKindSchema.safeParse(params.get('kind')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminCustomers({ q: q || undefined, kind, offset });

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
      <PageHeader title={t('customers.title')} lead={t('customers.lead')} />
      <div className="space-y-4">
        <SearchBox
          value={q}
          label={t('customers.searchLabel')}
          onSearch={(value) => setFilter('q', value)}
        />
        <FilterChips
          label={t('customers.filter')}
          value={kind}
          onChange={(value) => setFilter('kind', value)}
          options={[
            { value: undefined, label: t('customers.kind.all') },
            ...AdminCustomerKindSchema.options.map((value) => ({
              value,
              label: t(`customers.kind.${value}`),
            })),
          ]}
        />
      </div>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (list.data.items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('customers.empty')}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200">
            {list.data.items.map((customer) => (
              <li key={customer.id}>
                <Link
                  to={`/customers/${customer.id}`}
                  className="grid gap-1 px-4 py-4 hover:bg-base-300/50 sm:px-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center xl:gap-6"
                >
                  <span className="min-w-0 space-y-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[15px] font-bold">
                        {customer.name ?? t('customers.noName')}
                      </span>
                      {customer.anonymous && (
                        <span className={`${badgeClass} bg-base-300`}>
                          {t('customers.kind.anonymous')}
                        </span>
                      )}
                    </span>
                    <span className="sv-muted block truncate text-[15px]">
                      {customer.email ?? '–'}
                    </span>
                  </span>
                  <span className="sv-muted flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] tabular-nums xl:justify-end">
                    <span>
                      {t('customers.created', { date: formatDate(customer.createdAt, locale) })}
                    </span>
                    <span>
                      {t('customers.lastSignIn', {
                        date: customer.lastSignInAt
                          ? formatDate(customer.lastSignInAt, locale)
                          : '–',
                      })}
                    </span>
                    <span>{t('customers.books', { count: customer.books })}</span>
                    <span>{t('customers.purchases', { count: customer.purchases })}</span>
                    <span className="font-medium text-base-content">
                      {spentText(customer, locale)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      {list.data && (
        <Pager
          offset={offset}
          total={list.data.total}
          onChange={(value) => setFilter('offset', value)}
        />
      )}
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-box border border-base-300 bg-base-200 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Kundens side: profil, samtykker, bøger, køb, gaver, sager og historik.
// Aldrig interviewsvar, transskription eller bogtekst.
export function CustomerDetail() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const query = useAdminCustomer(id);
  const [issuing, setIssuing] = useState(false);

  const back = (
    <Link to="/customers" className="btn btn-ghost -ml-3">
      <ChevronLeftIcon className="size-4" />
      {t('customers.back')}
    </Link>
  );
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="space-y-3">
        {back}
        <Card>
          <p>{t('customers.notFound')}</p>
        </Card>
      </div>
    );
  }
  const data = query.data;
  if (!data) {
    return (
      <div className="space-y-3">
        {back}
        <LoadState pending={query.isPending} error={query.error} skeleton={<RowsSkeleton />} />
      </div>
    );
  }
  const { customer } = data;

  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={customer.name ?? t('customers.noName')}
        lead={customer.email ?? t('customers.noEmail')}
        action={
          <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
            <PlusIcon className="size-4" />
            {t('issue.title')}
          </button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <Profile data={data} />
        <Consents data={data} />
      </div>
      <Books data={data} />
      <Purchases data={data} />
      <Gifts data={data} />
      <Threads data={data} />
      <Section title={t('customers.history')}>
        <ActionLog actions={data.actions} />
      </Section>
      {issuing && (
        <IssueGiftPanel
          prefill={{
            customerId: customer.id,
            name: customer.name ?? '',
            email: customer.email ?? '',
            locale: customer.locale,
          }}
          onClose={() => setIssuing(false)}
        />
      )}
    </div>
  );
}

function Profile({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  const { customer } = data;
  return (
    <Section title={t('customers.profile')}>
      <Facts
        rows={[
          [t('customers.email'), customer.email],
          [t('customers.locale'), t(`support.locale.${customer.locale}`)],
          [
            t('customers.providers'),
            customer.anonymous
              ? t('customers.kind.anonymous')
              : customer.providers.join(', ') || null,
          ],
          [t('customers.createdAt'), formatDateTime(customer.createdAt, locale)],
          [
            t('customers.lastSignInAt'),
            customer.lastSignInAt && formatDateTime(customer.lastSignInAt, locale),
          ],
          [t('customers.spent'), spentText(customer, locale)],
        ]}
      />
    </Section>
  );
}

function Consents({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  const { story, voice, analytics } = data.consents;
  const no = t('customers.consent.no');
  return (
    <Section title={t('customers.consents')}>
      <Facts
        rows={[
          [t('customers.consent.story'), story ? formatDateTime(story, locale) : no],
          [
            t('customers.consent.voice'),
            voice
              ? `${formatDateTime(voice.at, locale)} · ${voice.version} · ${t(voice.hasSample ? 'customers.consent.sample' : 'customers.consent.noSample')}`
              : no,
          ],
          [
            t('customers.consent.analytics'),
            analytics
              ? `${formatDateTime(analytics.at, locale)}${analytics.version ? ` · ${analytics.version}` : ''}`
              : no,
          ],
        ]}
      />
    </Section>
  );
}

function Books({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  return (
    <Section title={t('customers.booksTitle')}>
      {data.books.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noBooks')}</p>
      ) : (
        <ul className="divide-y divide-base-300">
          {data.books.map((book) => (
            <li key={book.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className={`text-[15px] font-bold ${book.deletedAt ? 'line-through' : ''}`}>
                  {book.title}
                </span>
                <span className={`${badgeClass} bg-base-300`}>
                  {t(`customers.bookStatus.${book.status}`)}
                </span>
                <span className={`${badgeClass} border border-base-300`}>
                  {book.paidBy ? t(`customers.paidBy.${book.paidBy}`) : t('customers.unpaid')}
                </span>
                {book.deletedAt && (
                  <span className={`${badgeClass} border border-dashed border-base-content`}>
                    {t('customers.deleted', { date: formatDate(book.deletedAt, locale) })}
                  </span>
                )}
              </p>
              <p className="sv-muted text-[15px] tabular-nums">
                {t('customers.bookFacts', {
                  template: book.template,
                  pages: book.pages,
                  extra: book.extraPages,
                  cost: book.aiCost.toFixed(2),
                  date: formatDate(book.createdAt, locale),
                })}
              </p>
              {book.failedJob && (
                <p className="text-[15px]">
                  {t('customers.failedJob', {
                    step: book.failedJob.step,
                    date: formatDateTime(book.failedJob.at, locale),
                  })}
                  {book.failedJob.error && (
                    <span className="sv-muted block break-words">{book.failedJob.error}</span>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Purchases({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  return (
    <Section title={t('customers.purchasesTitle')}>
      {data.purchases.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noPurchases')}</p>
      ) : (
        <ul className="divide-y divide-base-300">
          {data.purchases.map((purchase) => (
            <li
              key={purchase.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
            >
              <span className="min-w-0 text-[15px]">
                <span className="sv-muted tabular-nums">{formatOrderNumber(purchase.number)}</span>{' '}
                <span className="font-medium">
                  {t(
                    purchase.kind === 'book'
                      ? 'customers.purchase.book'
                      : 'customers.purchase.gift',
                    { title: purchase.title },
                  )}
                </span>
                <span className="sv-muted block text-[13px]">
                  {formatDateTime(purchase.paidAt, locale)}
                  {purchase.paymentMethod && ` · ${purchase.paymentMethod}`}
                </span>
              </span>
              <span className="flex items-baseline gap-3 text-[15px]">
                <span className="font-medium tabular-nums">
                  {purchase.amount !== null && purchase.currency
                    ? formatMoney(purchase.amount, purchase.currency, locale)
                    : '–'}
                </span>
                {purchase.receiptUrl && (
                  <a href={purchase.receiptUrl} target="_blank" rel="noreferrer" className="link">
                    {t('customers.receipt')}
                  </a>
                )}
                {purchase.stripeUrl && (
                  <a href={purchase.stripeUrl} target="_blank" rel="noreferrer" className="link">
                    Stripe
                  </a>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Gifts({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  const rows = [
    ...data.gifts.given.map((gift) => ({
      gift,
      label: t('customers.giftGiven', { name: gift.recipientName }),
    })),
    ...data.gifts.redeemed.map((gift) => ({
      gift,
      label: t('customers.giftRedeemed', { name: gift.purchaser?.name ?? gift.fromName }),
    })),
  ];
  return (
    <Section title={t('customers.giftsTitle')}>
      {rows.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noGifts')}</p>
      ) : (
        <ul className="divide-y divide-base-300">
          {rows.map(({ gift, label }) => (
            <li key={`${gift.id}-${label}`} className="py-3 first:pt-0 last:pb-0">
              <Link
                to={`/gift-cards/${gift.id}`}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-[15px]">
                  <span className="link font-medium">{label}</span>
                  <span className="sv-muted block text-[13px]">
                    {t('giftCards.paidOn', { date: formatDate(gift.paidAt, locale) })}
                  </span>
                </span>
                <GiftStatusBadge status={gift.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Threads({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  return (
    <Section title={t('customers.threadsTitle')}>
      {data.threads.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noThreads')}</p>
      ) : (
        <ul className="divide-y divide-base-300">
          {data.threads.map((thread) => (
            <li key={thread.id} className="py-3 first:pt-0 last:pb-0">
              <Link
                to={thread.origin === 'feedback' ? '/feedback' : `/contact-requests/${thread.id}`}
                className="block text-[15px]"
              >
                <span className="sv-muted tabular-nums">#{thread.number}</span>{' '}
                <span className="link font-medium">{thread.subject || t('contact.noSubject')}</span>
                <span className="sv-muted block text-[13px]">
                  {formatDateTime(thread.lastMessageAt, locale)} ·{' '}
                  {t(
                    `contact.status.${thread.closedAt ? 'closed' : thread.handledAt ? 'handled' : thread.readAt ? 'read' : 'new'}`,
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
