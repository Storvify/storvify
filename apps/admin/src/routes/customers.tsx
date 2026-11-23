import { ApiError, useAdminCustomer, useAdminCustomers } from '@storvify/api-client';
import {
  AdminCustomerKindSchema,
  formatGiftCode,
  formatOrderNumber,
  type AdminCustomer,
  type AdminCustomerDetail,
} from '@storvify/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  formatDate,
  formatMoney,
  GiftActions,
  GiftStatusBadge,
  GiftTimeline,
  IssueGiftPanel,
} from '../components/customer-parts';
import { GiftIcon, LockIcon, SearchIcon } from '../components/icons';
import {
  alertClass,
  badgeClass,
  FilterChips,
  formatDateTime,
  LoadState,
  Pager,
} from '../components/support-parts';
import { RowsSkeleton } from '../components/skeleton';
import { UsersHeader } from '../components/users-header';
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

// Brugere (#86): alle med en profil, nyeste først. Søgning og filter står i
// adressen, så de overlever genindlæsning og tilbage-knappen. En tabel fra md
// og op, rækker på mobil.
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
      <UsersHeader />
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
          <>
            <div className="hidden overflow-x-auto rounded-box border border-base-300 bg-base-200 md:block">
              <table className="w-full text-[15px] tabular-nums">
                <thead>
                  <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                    <th scope="col" className="px-6 py-4 font-medium">{t('customers.user')}</th>
                    <th scope="col" className="px-3 py-4 font-medium">{t('customers.createdAt')}</th>
                    <th scope="col" className="px-3 py-4 font-medium">{t('customers.lastSignInAt')}</th>
                    <th scope="col" className="px-3 py-4 text-right font-medium">{t('customers.booksTitle')}</th>
                    <th scope="col" className="px-3 py-4 text-right font-medium">{t('customers.purchasesTitle')}</th>
                    <th scope="col" className="px-6 py-4 text-right font-medium">{t('customers.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((customer) => (
                    <tr
                      key={customer.id}
                      className="relative border-t border-base-300 transition-colors hover:bg-base-300/50"
                    >
                      <td className="max-w-80 px-6 py-3.5">
                        {/* Linket dækker hele rækken (after:inset-0 på den relative række). */}
                        <Link
                          to={`/users/${customer.id}`}
                          className="block truncate font-bold after:absolute after:inset-0"
                        >
                          {customer.name ?? t('customers.noName')}
                        </Link>
                        <span className="sv-muted flex min-w-0 items-center gap-2 text-sm">
                          <span className="truncate">{customer.email ?? '–'}</span>
                          {customer.anonymous && (
                            <span className={`${badgeClass} bg-base-300`}>
                              {t('customers.kind.anonymous')}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        {formatDate(customer.createdAt, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        {customer.lastSignInAt ? (
                          formatDate(customer.lastSignInAt, locale)
                        ) : (
                          <span className="sv-muted">{t('customers.never')}</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right">{customer.books}</td>
                      <td className="px-3 py-3.5 text-right">{customer.purchases}</td>
                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-right ${customer.spent.length ? 'font-bold' : 'sv-muted'}`}
                      >
                        {spentText(customer, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200 md:hidden">
              {list.data.items.map((customer) => (
                <li key={customer.id}>
                  <Link
                    to={`/users/${customer.id}`}
                    className="block space-y-1 px-4 py-4 hover:bg-base-300/50"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-[15px] font-bold">
                        {customer.name ?? t('customers.noName')}
                      </span>
                      <span className="shrink-0 text-[15px] font-medium tabular-nums">
                        {spentText(customer, locale)}
                      </span>
                    </span>
                    <span className="sv-muted block truncate text-[15px]">
                      {customer.email ?? t('customers.kind.anonymous')}
                    </span>
                    <span className="sv-muted flex flex-wrap gap-x-4 text-[13px] tabular-nums">
                      <span>
                        {t('customers.created', { date: formatDate(customer.createdAt, locale) })}
                      </span>
                      <span>{t('customers.books', { count: customer.books })}</span>
                      <span>{t('customers.purchases', { count: customer.purchases })}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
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

// Brugerens side: bøger, køb og gaver til venstre, samtykker, sager og
// historik til højre fra xl. Aldrig interviewsvar, transskription eller bogtekst.
export function CustomerDetail() {
  const { t, locale } = useI18n();
  const { id = '' } = useParams();
  const query = useAdminCustomer(id);
  const [issuing, setIssuing] = useState(false);
  const data = query.data;

  const crumbs = (
    <nav aria-label={t('customers.breadcrumb')} className="flex items-center gap-2 text-[15px]">
      <Link to="/users" className="link link-hover sv-muted">
        {t('customers.title')}
      </Link>
      {data && (
        <>
          <span aria-hidden className="sv-muted">/</span>
          <span className="truncate">{data.customer.name ?? t('customers.noName')}</span>
        </>
      )}
    </nav>
  );
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="space-y-3">
        {crumbs}
        <Card>
          <p>{t('customers.notFound')}</p>
        </Card>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="space-y-3">
        {crumbs}
        <LoadState pending={query.isPending} error={query.error} skeleton={<RowsSkeleton />} />
      </div>
    );
  }
  const { customer } = data;
  const chip = `${badgeClass} h-8 bg-base-300 px-3`;
  const providers = customer.providers
    .map((provider) =>
      provider === 'email' ? t('customers.email') : provider[0]!.toUpperCase() + provider.slice(1),
    )
    .join(', ');

  return (
    <div className="space-y-6">
      {crumbs}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-3">
          <div className="space-y-1">
            <h1 className="sv-display text-3xl sm:text-[34px]">
              {customer.name ?? t('customers.noName')}
            </h1>
            <p className="sv-muted break-words">{customer.email ?? t('customers.noEmail')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={chip}>
              {customer.anonymous
                ? t('customers.kind.anonymous')
                : t('customers.loginWith', { providers: providers || '–' })}
            </span>
            <span className={chip}>{t(`support.locale.${customer.locale}`)}</span>
            <span className={chip}>
              {t('customers.created', { date: formatDate(customer.createdAt, locale) })}
            </span>
            <span className={chip}>
              {t('customers.lastSignIn', {
                date: customer.lastSignInAt
                  ? formatDateTime(customer.lastSignInAt, locale)
                  : t('customers.never').toLowerCase(),
              })}
            </span>
            {customer.spent.length > 0 && (
              <span className={chip}>
                {t('customers.spentChip', { amount: spentText(customer, locale) })}
              </span>
            )}
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
          <GiftIcon className="size-[18px]" />
          {t('issue.title')}
        </button>
      </div>
      <p className="flex items-start gap-2.5 rounded-xl bg-base-300 px-4 py-3 text-[15px]">
        <LockIcon className="mt-0.5 size-[18px] shrink-0" />
        {t('customers.privacy')}
      </p>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <div className="min-w-0 space-y-6">
          <Books data={data} />
          <Purchases data={data} />
          <Gifts data={data} />
        </div>
        <div className="min-w-0 space-y-6">
          <Consents data={data} />
          <Threads data={data} />
          <Section title={t('customers.history')}>
            <ActionLog actions={data.actions} />
          </Section>
        </div>
      </div>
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

function Consents({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  const { story, voice, analytics } = data.consents;
  const no = t('customers.consent.no');
  return (
    <Section title={t('customers.consents')}>
      <dl className="space-y-3 text-[15px]">
        <div>
          <dt className="sv-muted">{t('customers.consent.story')}</dt>
          <dd>{story ? formatDateTime(story, locale) : no}</dd>
        </div>
        <div>
          <dt className="sv-muted">{t('customers.consent.voice')}</dt>
          <dd>{voice ? `${formatDateTime(voice.at, locale)} · ${voice.version}` : no}</dd>
          {voice && (
            <dd className="mt-1.5">
              <span className={`${badgeClass} ${voice.hasSample ? 'bg-accent text-accent-content' : 'border border-base-300'}`}>
                {t(voice.hasSample ? 'customers.consent.sample' : 'customers.consent.noSample')}
              </span>
            </dd>
          )}
        </div>
        <div>
          <dt className="sv-muted">{t('customers.consent.analytics')}</dt>
          <dd>
            {analytics
              ? `${formatDateTime(analytics.at, locale)}${analytics.version ? ` · ${analytics.version}` : ''}`
              : no}
          </dd>
        </div>
      </dl>
    </Section>
  );
}

/** En lille etiket over en værdi i bogens og gavens kasser. */
function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="sv-muted text-[13px]">{label}</p>
      <p className="text-[15px] font-medium tabular-nums">{children}</p>
    </div>
  );
}

// Kasse inde i en sektion, som bøgerne og gaverne står i.
const itemClass = 'space-y-4 rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5';

function Books({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  return (
    <Section title={t('customers.booksTitle')}>
      {data.books.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noBooks')}</p>
      ) : (
        data.books.map((book) => (
          <article key={book.id} className={itemClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={`text-[17px] font-bold ${book.deletedAt ? 'line-through' : ''}`}>
                {book.title}
              </h3>
              <span className="flex flex-wrap gap-2">
                <span
                  className={`${badgeClass} ${book.paidBy ? 'bg-base-content text-base-100' : 'border border-base-300'}`}
                >
                  {book.paidBy ? t(`customers.paidBy.${book.paidBy}`) : t('customers.unpaid')}
                </span>
                {book.deletedAt && (
                  <span className={`${badgeClass} border border-dashed border-base-content`}>
                    {t('customers.deleted', { date: formatDate(book.deletedAt, locale) })}
                  </span>
                )}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label={t('customers.step')}>{t(`customers.bookStatus.${book.status}`)}</Stat>
              <Stat label={t('customers.pages')}>
                {book.extraPages
                  ? t('customers.pagesExtra', { pages: book.pages - book.extraPages, extra: book.extraPages })
                  : book.pages}
              </Stat>
              <Stat label={t('customers.aiCost')}>${book.aiCost.toFixed(2)}</Stat>
              <Stat label={t('customers.createdAt')}>{formatDate(book.createdAt, locale)}</Stat>
            </div>
            {book.failedJob && (
              <div className={alertClass}>
                <p className="min-w-0">
                  {t('customers.failedJob', {
                    step: book.failedJob.step,
                    date: formatDateTime(book.failedJob.at, locale),
                  })}
                  {book.failedJob.error && (
                    <span className="sv-muted block break-words">{book.failedJob.error}</span>
                  )}
                </p>
              </div>
            )}
          </article>
        ))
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
        <div className="-mx-5 overflow-x-auto sm:-mx-7">
          <table className="w-full min-w-[34rem] text-[15px] tabular-nums">
            <thead>
              <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                <th scope="col" className="px-5 pb-3 font-medium sm:pl-7">{t('customers.order')}</th>
                <th scope="col" className="px-3 pb-3 font-medium">{t('customers.what')}</th>
                <th scope="col" className="px-3 pb-3 text-right font-medium">{t('customers.amount')}</th>
                <th scope="col" className="px-5 pb-3 sm:pr-7">
                  <span className="sr-only">{t('customers.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.purchases.map((purchase) => (
                <tr key={purchase.id} className="border-t border-base-300">
                  <td className="px-5 py-3 sm:pl-7">
                    <span className="font-medium">{formatOrderNumber(purchase.number)}</span>
                    <span className="sv-muted block text-[13px]">
                      {formatDate(purchase.paidAt, locale)}
                      {purchase.paymentMethod && ` · ${purchase.paymentMethod}`}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    {t(
                      purchase.kind === 'book' ? 'customers.purchase.book' : 'customers.purchase.gift',
                      { title: purchase.title },
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-medium">
                    {purchase.amount !== null && purchase.currency
                      ? formatMoney(purchase.amount, purchase.currency, locale)
                      : '–'}
                  </td>
                  <td className="px-5 py-3 sm:pr-7">
                    <span className="flex justify-end gap-2">
                      {purchase.receiptUrl && (
                        <a href={purchase.receiptUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                          {t('customers.receipt')}
                        </a>
                      )}
                      {purchase.stripeUrl && (
                        <a href={purchase.stripeUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
                          Stripe
                        </a>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Gifts({ data }: { data: AdminCustomerDetail }) {
  const { t } = useI18n();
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
        rows.map(({ gift, label }) => (
          <article key={`${gift.id}-${label}`} className={itemClass}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 text-[15px]">
                <Link to={`/users/gift-cards/${gift.id}`} className="link font-bold">
                  {label}
                </Link>
                <span className="sv-muted block text-[13px]">
                  {gift.source === 'issued'
                    ? [t('giftCards.source.issued'), gift.issueReason && t(`issue.reason.${gift.issueReason}`)]
                        .filter(Boolean)
                        .join(' · ')
                    : `${t('giftCards.source.purchased')} · ${formatOrderNumber(gift.number)}`}
                  {` · ${formatGiftCode(gift.code)}`}
                </span>
              </p>
              <GiftStatusBadge status={gift.status} />
            </div>
            <GiftTimeline gift={gift} />
            {(gift.status === 'scheduled' || gift.status === 'sent') && <GiftActions gift={gift} />}
          </article>
        ))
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
        <ul className="space-y-2">
          {data.threads.map((thread) => (
            <li key={thread.id}>
              <Link
                to={thread.origin === 'feedback' ? '/feedback' : `/contact-requests/${thread.id}`}
                className="block rounded-xl border border-base-300 bg-base-100 px-4 py-3 text-[15px] transition-colors hover:border-base-content/40"
              >
                <span className="block font-medium">{thread.subject || t('contact.noSubject')}</span>
                <span className="sv-muted block text-[13px]">
                  #{thread.number} · {formatDateTime(thread.lastMessageAt, locale)} ·{' '}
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
