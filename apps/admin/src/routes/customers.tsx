import { hasStatus, useAdminCustomer, useAdminCustomers, useRetryBookAudio } from '@storvify/api-client';
import {
  AdminCustomerKindSchema,
  contactStatusOf,
  formatGiftCode,
  formatOrderNumber,
  isGiftOpen,
  USD_TO_DKK,
  usdToOre,
  type AdminCustomer,
  type AdminCustomerDetail,
} from '@storvify/shared';
import { Fragment, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  GiftActions,
  GiftStatusBadge,
  GiftTimeline,
  GrantCreditPanel,
  IssueGiftPanel,
  KeyFigure,
  SearchBox,
} from '../components/customer-parts';
import { DeathPanel } from '../components/death-panel';
import { NarratorDelete } from '../components/narrator-delete';
import { CheckIcon, CloseIcon, GiftIcon, LockIcon, RetryIcon } from '../components/icons';
import {
  badgeClass,
  FilterButton,
  formatDateTime,
  LoadState,
  Pager,
  softButton,
} from '../components/support-parts';
import { PurchaseRefund, RefundForm } from '../components/refund-parts';
import { RowsSkeleton } from '../components/skeleton';
import { UsersHeader } from '../components/section-header';
import { useI18n } from '../i18n/i18n';
import { Spaced } from '../components/spaced';
import { paths } from '../lib/paths';
import { formatDate, formatMoney } from '../lib/format';

function spentText(customer: AdminCustomer, locale: string): string {
  return customer.spent.map((s) => formatMoney(s.amount, s.currency, locale)).join(' + ') || '–';
}

// Tilgængelig kredit (docs/DOMAIN.md, "Kredit"), udregnet i api'en.
function creditText(customer: AdminCustomer, locale: string): string {
  return customer.credit.map((c) => formatMoney(c.amount, c.currency, locale)).join(' + ') || '–';
}

// Brugere (#86): alle med en profil, nyeste først. Søgning og filter står i
// adressen, så de overlever genindlæsning og tilbage-knappen. En tabel fra lg
// og op, rækker herunder. Datoerne kommer først med, når der er plads, så
// tabellen ikke skal rulles sidelæns ved siden af menuen.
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
      {/* Filteret står lige til højre for søgefeltet, som under Henvendelser. */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 sm:max-w-md">
          <SearchBox
            value={q}
            label={t('customers.searchLabel')}
            onSearch={(value) => setFilter('q', value)}
          />
        </div>
        <FilterButton
          className="size-10"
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
            <div className="hidden overflow-x-auto rounded-box border border-line bg-base-200 lg:block">
              <table className="table text-[15px] tabular-nums">
                <thead>
                  <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                    <th scope="col" className="pl-6 font-medium">
                      {t('customers.user')}
                    </th>
                    <th scope="col" className="hidden pl-8 font-medium xl:table-cell">
                      {t('customers.createdAt')}
                    </th>
                    <th scope="col" className="hidden pl-8 font-medium 2xl:table-cell">
                      {t('customers.lastSignInAt')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('customers.booksTitle')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('customers.purchasesTitle')}
                    </th>
                    <th scope="col" className="pl-8 font-medium text-right">
                      {t('customers.creditColumn')}
                    </th>
                    <th scope="col" className="pr-6 font-medium text-right">
                      {t('customers.total')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((customer) => (
                    <tr
                      key={customer.id}
                      className="relative transition-colors hover:bg-base-300/50"
                    >
                      {/* Tager restpladsen og afkorter navn og mail i stedet for at skubbe tabellen bredere. */}
                      <td className="w-full max-w-0 pl-6">
                        {/* Linket dækker hele rækken (after:inset-0 på den relative række). */}
                        <Link
                          to={paths.user(customer.id)}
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
                      <td className="hidden whitespace-nowrap pl-8 xl:table-cell">
                        {formatDate(customer.createdAt, locale)}
                      </td>
                      <td className="hidden whitespace-nowrap pl-8 2xl:table-cell">
                        {customer.lastSignInAt ? (
                          formatDate(customer.lastSignInAt, locale)
                        ) : (
                          <span className="sv-muted">{t('customers.never')}</span>
                        )}
                      </td>
                      <td className="pl-8">{customer.books}</td>
                      <td className="pl-8">{customer.purchases}</td>
                      <td
                        className={`whitespace-nowrap pl-8 text-right ${customer.credit.length ? 'font-bold' : 'sv-muted'}`}
                      >
                        {creditText(customer, locale)}
                      </td>
                      <td
                        className={`whitespace-nowrap pr-6 text-right ${customer.spent.length ? 'font-bold' : 'sv-muted'}`}
                      >
                        {spentText(customer, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line overflow-hidden rounded-box border border-line bg-base-200 lg:hidden">
              {list.data.items.map((customer) => (
                <li key={customer.id}>
                  <Link
                    to={paths.user(customer.id)}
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
                      {customer.credit.length > 0 && (
                        <span>{t('customers.creditChip', { amount: creditText(customer, locale) })}</span>
                      )}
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
    <section className="space-y-4 rounded-box border border-line bg-base-200 p-5 sm:p-7">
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
  const [granting, setGranting] = useState(false);
  const [reportingDeath, setReportingDeath] = useState(false);
  const data = query.data;

  const crumbs = (
    <nav aria-label={t('customers.breadcrumb')} className="flex items-center gap-2 text-[15px]">
      <Link to={paths.users} className="link link-hover sv-muted">
        {t('customers.title')}
      </Link>
      {data && (
        <>
          <span aria-hidden className="sv-muted">
            /
          </span>
          <span className="truncate">{data.customer.name ?? t('customers.noName')}</span>
        </>
      )}
    </nav>
  );
  if (hasStatus(query.error, 404)) {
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
  const providers = customer.providers
    .map((provider) =>
      provider === 'email' ? t('customers.email') : provider[0]!.toUpperCase() + provider.slice(1),
    )
    .join(', ');

  return (
    <div className="space-y-6">
      {crumbs}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="sv-display text-3xl sm:text-[34px]">
              {customer.name ?? t('customers.noName')}
            </h1>
            {customer.tester && (
              <span className={`${badgeClass} bg-accent/25 font-medium`}>
                {t('customers.tester')}
              </span>
            )}
          </div>
          <p className="break-words text-[17px]">{customer.email ?? t('customers.noEmail')}</p>
          {/* Det praktiske står samlet og dæmpet, så beløbene herunder springer i øjnene. */}
          <p className="sv-muted text-[15px]">
            <Spaced>
              {customer.anonymous
                ? t('customers.kind.anonymous')
                : t('customers.loginWith', { providers: providers || '–' })}
              {t(`support.locale.${customer.locale}`)}
              {t('customers.created', { date: formatDate(customer.createdAt, locale) })}
              {t('customers.lastSignIn', {
                date: customer.lastSignInAt
                  ? formatDateTime(customer.lastSignInAt, locale)
                  : t('customers.never').toLowerCase(),
              })}
            </Spaced>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.canCloseAfterDeath && (
            <button type="button" className={softButton} onClick={() => setReportingDeath(true)}>
              {t('death.title')}
            </button>
          )}
          {data.canGrantCredit && (
            <button type="button" className={softButton} onClick={() => setGranting(true)}>
              {t('credit.title')}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
            <GiftIcon className="size-[18px]" />
            {t('issue.title')}
          </button>
        </div>
      </div>
      <div className="space-y-3">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KeyFigure label={t('customers.booksTitle')}>{customer.books}</KeyFigure>
          <KeyFigure label={t('customers.purchasesTitle')}>{customer.purchases}</KeyFigure>
          <KeyFigure label={t('customers.total')} empty={customer.spent.length === 0}>
            {spentText(customer, locale)}
          </KeyFigure>
          <KeyFigure label={t('customers.creditColumn')} empty={customer.credit.length === 0}>
            {creditText(customer, locale)}
          </KeyFigure>
        </dl>
        <p className="sv-muted flex items-start gap-2 text-[13px]">
          <LockIcon className="mt-px size-4 shrink-0" />
          {t('customers.privacy')}
        </p>
      </div>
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
      {reportingDeath && (
        <DeathPanel
          customerId={customer.id}
          name={customer.name ?? customer.email ?? t('customers.noName')}
          onClose={() => setReportingDeath(false)}
        />
      )}
      {granting && <GrantCreditPanel customerId={customer.id} onClose={() => setGranting(false)} />}
    </div>
  );
}

/** Et samtykke med flueben eller kryds foran, så status ses med det samme. */
function Consent({
  label,
  given,
  children,
}: {
  label: string;
  given: boolean;
  children: ReactNode;
}) {
  const Icon = given ? CheckIcon : CloseIcon;
  return (
    <div className="flex gap-3">
      <span
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${given ? 'bg-accent/25' : 'sv-muted bg-base-300'}`}
      >
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0">
        <dt className="font-medium">{label}</dt>
        {children}
      </div>
    </div>
  );
}

function Consents({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  const { story, voice, analytics } = data.consents;
  const no = t('customers.consent.no');
  return (
    <Section title={t('customers.consents')}>
      <dl className="space-y-4 text-[15px]">
        <Consent label={t('customers.consent.story')} given={story !== null}>
          <dd className="sv-muted text-[13px]">{story ? formatDateTime(story, locale) : no}</dd>
        </Consent>
        <Consent label={t('customers.consent.voice')} given={voice !== null}>
          <dd className="sv-muted text-[13px]">
            {voice ? (
              <Spaced>
                {formatDateTime(voice.at, locale)}
                {voice.version}
              </Spaced>
            ) : (
              no
            )}
          </dd>
          {voice && (
            <dd className="mt-1.5">
              <span
                className={`${badgeClass} ${voice.hasSample ? 'bg-accent text-accent-content' : 'border border-line'}`}
              >
                {t(voice.hasSample ? 'customers.consent.sample' : 'customers.consent.noSample')}
              </span>
            </dd>
          )}
        </Consent>
        <Consent label={t('customers.consent.analytics')} given={analytics !== null}>
          <dd className="sv-muted text-[13px]">
            {analytics ? (
              <Spaced>
                {formatDateTime(analytics.at, locale)}
                {analytics.version}
              </Spaced>
            ) : (
              no
            )}
          </dd>
        </Consent>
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

/**
 * AI-forbruget i kroner med den faste kurs. USD-beløbet står i et tooltip ved
 * hover, og ved tryk, så det også kan ses på mobil.
 */
function AiCost({ usd }: { usd: number }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const tip = t('customers.aiCostTip', {
    usd: formatMoney(Math.round(usd * 100), 'usd', locale),
    rate: formatMoney(Math.round(USD_TO_DKK * 100), 'dkk', locale),
  });
  return (
    <button
      type="button"
      onClick={() => setOpen((value) => !value)}
      onBlur={() => setOpen(false)}
      aria-label={tip}
      className={`tooltip cursor-help underline decoration-dotted underline-offset-4 ${open ? 'tooltip-open' : ''}`}
      data-tip={tip}
    >
      {formatMoney(usdToOre(usd), 'dkk', locale)}
    </button>
  );
}

// Kasse inde i en sektion, som bøgerne og gaverne står i.
const itemClass = 'space-y-4 rounded-2xl border border-line bg-base-100 p-4 sm:p-5';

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
                  className={`${badgeClass} ${book.paidBy ? 'bg-base-content text-base-100' : 'border border-line'}`}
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
                  ? t('customers.pagesExtra', {
                      pages: book.pages - book.extraPages,
                      extra: book.extraPages,
                    })
                  : book.pages}
              </Stat>
              <Stat label={t('customers.aiCost')}>
                <AiCost usd={book.aiCost} />
              </Stat>
              <Stat label={t('customers.createdAt')}>{formatDate(book.createdAt, locale)}</Stat>
            </div>
            {book.status === 'generating_audio' && !book.deletedAt && <RetryAudio bookId={book.id} />}
            {book.canDeleteForNarrator && <NarratorDelete customerId={data.customer.id} bookId={book.id} />}
          </article>
        ))
      )}
    </Section>
  );
}

// Når oplæsningen er gået i stå. Et tryk for meget gør ingen skade: kapitler
// med lyd læses ikke op igen.
function RetryAudio({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const retry = useRetryBookAudio();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => retry.mutate(bookId)}
        disabled={retry.isPending || retry.isSuccess}
        className={softButton}
      >
        <RetryIcon className="size-4" />
        {t('customers.retryAudio')}
      </button>
      <p role="status" className="text-[15px]">
        {retry.isSuccess && t('customers.retryAudioDone')}
        {retry.isError && t('customers.retryAudioError')}
      </p>
    </div>
  );
}

function Purchases({ data }: { data: AdminCustomerDetail }) {
  const { t, locale } = useI18n();
  // Købet, hvis refusionsformular er åben.
  const [refunding, setRefunding] = useState<string | null>(null);
  return (
    <Section title={t('customers.purchasesTitle')}>
      {data.purchases.length === 0 ? (
        <p className="sv-muted text-[15px]">{t('customers.noPurchases')}</p>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-7">
          <table className="table min-w-[34rem] text-[15px] tabular-nums">
            <thead>
              <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                <th scope="col" className="pl-5 sm:pl-7 font-medium">
                  {t('customers.order')}
                </th>
                <th scope="col" className="font-medium text-center">
                  {t('customers.what')}
                </th>
                <th scope="col" className="font-medium text-center">
                  {t('customers.amount')}
                </th>
                <th scope="col" className="pr-5 sm:pr-7 text-right">
                  <span className="sr-only">{t('customers.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.purchases.map((purchase) => (
                <Fragment key={purchase.id}>
                <tr>
                  <td className="pl-5 sm:pl-7">
                    <span className="font-medium">{formatOrderNumber(purchase.number)}</span>
                    <span className="sv-muted block text-[13px]">
                      <Spaced>
                        {formatDate(purchase.paidAt, locale)}
                        {purchase.paymentMethod}
                      </Spaced>
                    </span>
                  </td>
                  <td className="text-center">
                    {t(
                      purchase.kind === 'gift'
                        ? 'customers.purchase.gift'
                        : purchase.title
                          ? 'customers.purchase.book'
                          : 'customers.purchase.deletedBook',
                      { title: purchase.title },
                    )}
                  </td>
                  <td className="whitespace-nowrap font-medium text-center">
                    {purchase.amount !== null && purchase.currency
                      ? formatMoney(purchase.amount, purchase.currency, locale)
                      : '–'}
                    <PurchaseRefund purchase={purchase} />
                  </td>
                  <td className="pr-5 sm:pr-7 text-right">
                    <span className="flex justify-end gap-2">
                      {purchase.receiptUrl && (
                        <a
                          href={purchase.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`${softButton} btn-sm`}
                        >
                          {t('customers.receipt')}
                        </a>
                      )}
                      {purchase.stripeUrl && (
                        <a
                          href={purchase.stripeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`${softButton} btn-sm`}
                        >
                          Stripe
                        </a>
                      )}
                      {purchase.refunds.refundable > 0 && !purchase.refunds.open && (
                        <button
                          type="button"
                          aria-expanded={refunding === purchase.id}
                          onClick={() => setRefunding(refunding === purchase.id ? null : purchase.id)}
                          className="btn btn-ghost btn-sm"
                        >
                          {t('refunds.refund')}
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
                {refunding === purchase.id && (
                  <tr>
                    <td colSpan={4} className="px-5 sm:px-7">
                      <RefundForm purchase={purchase} onDone={() => setRefunding(null)} />
                    </td>
                  </tr>
                )}
                </Fragment>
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
                <Link to={paths.giftCard(gift.id)} className="link font-bold">
                  {label}
                </Link>
                <span className="sv-muted block text-[13px]">
                  <Spaced>
                    {t(gift.source === 'issued' ? 'giftCards.source.issued' : 'giftCards.source.purchased')}
                    {gift.source === 'issued'
                      ? gift.issueReason && t(`issue.reason.${gift.issueReason}`)
                      : formatOrderNumber(gift.number)}
                    {formatGiftCode(gift.code)}
                  </Spaced>
                </span>
              </p>
              <GiftStatusBadge status={gift.status} />
            </div>
            <GiftTimeline gift={gift} />
            {isGiftOpen(gift.status) && <GiftActions gift={gift} />}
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
                to={thread.origin === 'feedback' ? paths.feedback : paths.contactRequest(thread.id)}
                className="block rounded-xl border border-line bg-base-100 px-4 py-3 text-[15px] transition-colors hover:border-base-content/40"
              >
                <span className="block font-medium">
                  {thread.subject || t('contact.noSubject')}
                </span>
                <span className="sv-muted block text-[13px]">
                  <Spaced>
                    {`#${thread.number}`}
                    {formatDateTime(thread.lastMessageAt, locale)}
                    {t(`contact.status.${contactStatusOf(thread)}`)}
                  </Spaced>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
