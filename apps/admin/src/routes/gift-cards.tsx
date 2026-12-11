import {
  hasStatus,
  useAdminActions,
  useAdminGiftCard,
  useAdminGiftCards,
  useAdminGiftPrice,
} from '@storvify/api-client';
import {
  ADMIN_ACTION_AREA,
  actionsInArea,
  AdminActionAreaSchema,
  AdminActionPeriodSchema,
  AdminActionSchema,
  AdminGiftSourceSchema,
  formatGiftCode,
  formatOrderNumber,
  giftValue,
  isGiftOpen,
  type AdminGiftCard,
} from '@storvify/shared';
import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  Facts,
  GiftActions,
  GiftStatusBadge,
  GiftTimeline,
  KeyFigure,
  SearchBox,
} from '../components/customer-parts';
import {
  badgeClass,
  LoadState,
  PageHeader,
  Pager,
  softButton,
} from '../components/support-parts';
import { ChevronRightIcon, UserIcon } from '../components/icons';
import { RowsSkeleton } from '../components/skeleton';
import { UsersHeader } from '../components/users-header';
import { useI18n } from '../i18n/i18n';
import { Spaced } from '../components/spaced';
import { paths } from '../lib/paths';
import { formatDate, formatMoney } from '../lib/format';

// Fanen Gavekort under Brugere: alle gavekort, købte og udstedte (#86),
// nyeste først. Også dem, der endnu ikke hører til en bruger. En tabel fra lg
// og op (Fra kommer med fra xl), rækker herunder; et gavekort åbnes på sin
// egen side.
export function GiftCards() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const source = AdminGiftSourceSchema.safeParse(params.get('source')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminGiftCards({ q: q || undefined, source, offset });

  const setFilter = (key: string, value: string | number | undefined) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === undefined || value === '' || value === 0) next.delete(key);
      else next.set(key, String(value));
      if (key !== 'offset') next.delete('offset');
      return next;
    });

  const sources = [undefined, ...AdminGiftSourceSchema.options];

  return (
    <div className="space-y-6">
      <UsersHeader />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-80">
            <SearchBox
              value={q}
              label={t('giftCards.searchLabel')}
              onSearch={(value) => setFilter('q', value)}
            />
          </div>
          <div
            role="group"
            aria-label={t('giftCards.filterSource')}
            className="inline-flex rounded-full bg-base-200 p-1"
          >
            {sources.map((value) => (
              <button
                key={value ?? 'all'}
                type="button"
                aria-pressed={source === value}
                onClick={() => setFilter('source', value)}
                className="inline-flex h-10 items-center rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content"
              >
                {t(value ? `giftCards.sourceTab.${value}` : 'giftCards.status.all')}
              </button>
            ))}
          </div>
        </div>
      </div>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (list.data.items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('giftCards.empty')}</p>
          </Card>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-base-300 bg-base-200 lg:block">
              <table className="table text-[15px] tabular-nums">
                <thead>
                  <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                    <th scope="col" className="pl-6 font-medium">
                      {t('giftCards.toColumn')}
                    </th>
                    <th scope="col" className="hidden pl-8 font-medium xl:table-cell">
                      {t('giftCards.from')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('giftCards.origin')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('giftCards.statusColumn')}
                    </th>
                    <th scope="col" className="pr-6 font-medium text-right">
                      {t('giftCards.validUntil')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((gift) => (
                    <tr key={gift.id} className="relative transition-colors hover:bg-base-300/50">
                      {/* Tager restpladsen og afkorter i stedet for at skubbe tabellen bredere. */}
                      <td className="w-full max-w-0 pl-6">
                        {/* Linket dækker hele rækken (after:inset-0 på den relative række). */}
                        <Link
                          to={paths.giftCard(gift.id)}
                          className="block truncate font-bold after:absolute after:inset-0"
                        >
                          {gift.recipientName}
                        </Link>
                        <GiftCode gift={gift} />
                      </td>
                      <td className="hidden max-w-56 truncate pl-8 xl:table-cell">{giver(gift)}</td>
                      <td className="whitespace-nowrap pl-8">
                        <Origin gift={gift} />
                      </td>
                      <td className="pl-8">
                        <StatusBadge gift={gift} />
                      </td>
                      <td className="whitespace-nowrap pr-6 text-right">
                        <ValidUntil gift={gift} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200 lg:hidden">
              {list.data.items.map((gift) => (
                <li key={gift.id}>
                  <Link
                    to={paths.giftCard(gift.id)}
                    className="block space-y-1 px-4 py-4 hover:bg-base-300/50"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-[15px] font-bold">{gift.recipientName}</span>
                      <StatusBadge gift={gift} />
                    </span>
                    <GiftCode gift={gift} />
                    <span className="sv-muted block text-[13px]">
                      <Spaced>
                        {t('giftCards.fromName', { name: giver(gift) })}
                        <Origin gift={gift} inline />
                      </Spaced>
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

/** Hvem gavekortet er fra: køberen, hvis der er en konto, ellers navnet på kortet. */
function giver(gift: AdminGiftCard): string {
  return gift.purchaser
    ? (gift.purchaser.name ?? gift.purchaser.email ?? gift.fromName)
    : gift.fromName;
}

/** Koden dæmpet under navnet; et annulleret gavekort er streget over. */
function GiftCode({ gift }: { gift: AdminGiftCard }) {
  return (
    <span
      className={`sv-muted block font-mono text-[13px] tracking-wider ${gift.status === 'cancelled' ? 'line-through' : ''}`}
    >
      {formatGiftCode(gift.code)}
    </span>
  );
}

/**
 * Oprindelsen som tekst i listen: "Udstedt" over grunden, "Købt" over
 * ordrenummeret. `inline` sætter det på én linje til rækkerne på mobil.
 */
function Origin({ gift, inline = false }: { gift: AdminGiftCard; inline?: boolean }) {
  const { t } = useI18n();
  const issued = gift.source === 'issued';
  const kind = t(issued ? 'giftCards.source.issued' : 'giftCards.source.purchased');
  const detail = issued
    ? gift.issueReason && t(`issue.reason.${gift.issueReason}`)
    : formatOrderNumber(gift.number);
  if (inline)
    return (
      <Spaced>
        {kind}
        {detail}
      </Spaced>
    );
  return (
    <>
      <span className="block">{kind}</span>
      {detail && <span className="sv-muted block text-[13px]">{detail}</span>}
    </>
  );
}

/** "Udstedt" og "Kompensation" med kant, "Købt" og "SV-1060" med fyld. */
function OriginBadge({ gift }: { gift: AdminGiftCard }) {
  const { t } = useI18n();
  return gift.source === 'issued' ? (
    <span className={`${badgeClass} border border-base-content/60 font-medium`}>
      <Spaced>
        {t('giftCards.source.issued')}
        {gift.issueReason && t(`issue.reason.${gift.issueReason}`)}
      </Spaced>
    </span>
  ) : (
    <span className={`${badgeClass} bg-base-300`}>
      <Spaced>
        {t('giftCards.source.purchased')}
        {formatOrderNumber(gift.number)}
      </Spaced>
    </span>
  );
}

/** Status; et planlagt gavekort viser også datoen, det sendes. */
function StatusBadge({ gift }: { gift: AdminGiftCard }) {
  const { t, locale } = useI18n();
  if (gift.status !== 'scheduled') return <GiftStatusBadge status={gift.status} />;
  return (
    <span className={`${badgeClass} bg-base-300`}>
      {t('giftCards.scheduledFor', { date: formatDate(gift.deliverOn, locale) })}
    </span>
  );
}

/** Udløbsdatoen, så længe gavekortet kan indløses. */
function ValidUntil({ gift }: { gift: AdminGiftCard }) {
  const { locale } = useI18n();
  return isGiftOpen(gift.status) ? (
    <>{formatDate(gift.expiresOn, locale)}</>
  ) : (
    <span className="sv-muted">–</span>
  );
}

// Et gavekort på sin egen side: forløbet, detaljerne og handlingerne til
// venstre, historikken til højre fra xl.
export function GiftCardDetail() {
  const { t, locale } = useI18n();
  const { id = '' } = useParams();
  const query = useAdminGiftCard(id);
  const gift = query.data;
  const basePrice = useAdminGiftPrice().data ?? null;

  const crumbs = (
    <nav aria-label={t('customers.breadcrumb')} className="flex items-center gap-2 text-[15px]">
      <Link to={paths.giftCards} className="link link-hover sv-muted">
        {t('users.tab.giftCards')}
      </Link>
      {gift && (
        <>
          <span aria-hidden className="sv-muted">
            /
          </span>
          <span className="font-mono tracking-wider">{formatGiftCode(gift.code)}</span>
        </>
      )}
    </nav>
  );
  if (hasStatus(query.error, 404)) {
    return (
      <div className="space-y-3">
        {crumbs}
        <Card>
          <p>{t('giftCards.notFound')}</p>
        </Card>
      </div>
    );
  }
  if (!gift) {
    return (
      <div className="space-y-3">
        {crumbs}
        <LoadState pending={query.isPending} error={query.error} skeleton={<RowsSkeleton />} />
      </div>
    );
  }

  const open = isGiftOpen(gift.status);
  // Det, gavekortet er værd: betalt, eller for et udstedt grundprisen plus siderne.
  const value = giftValue(gift, basePrice);
  // Én række pr. kunde, gavekortet hører til. Samme person vises kun én gang.
  const customers = [
    { person: gift.purchaser, label: t('giftCards.goToBuyer') },
    { person: gift.issuedTo, label: t('giftCards.goToIssuedTo') },
    { person: gift.redeemedBy, label: t('giftCards.goToRedeemer') },
  ].filter(
    (entry, index, all): entry is { person: NonNullable<typeof entry.person>; label: string } =>
      entry.person !== null && all.findIndex((other) => other.person?.id === entry.person?.id) === index,
  );

  return (
    <div className="space-y-6">
      {crumbs}
      <header className="space-y-3">
        <h1 className="sv-display text-3xl sm:text-[34px]">
          {t('giftCards.to', { name: gift.recipientName })}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge gift={gift} />
          <OriginBadge gift={gift} />
        </div>
      </header>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <KeyFigure label={t('giftCards.amount')} empty={!value}>
          {value ? formatMoney(value.amount, value.currency, locale) : '–'}
        </KeyFigure>
        <KeyFigure label={t('giftCards.extraPages')}>{gift.extraPages}</KeyFigure>
        {/* Fylder hele rækken, når der kun er to kolonner, så der ikke står et hul. */}
        <div className="col-span-2 grid sm:col-span-1">
          <KeyFigure label={t('giftCards.validUntil')} empty={!open}>
            {open ? formatDate(gift.expiresOn, locale) : '–'}
          </KeyFigure>
        </div>
      </dl>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <article className="min-w-0 space-y-6 rounded-box border border-base-300 bg-base-200 p-5 sm:p-7">
          <GiftTimeline gift={gift} />
          <Facts
            rows={[
              ...(gift.source === 'issued'
                ? [
                    [
                      t('giftCards.issuedFor'),
                      gift.issueReason && t(`issue.reason.${gift.issueReason}`),
                    ] satisfies [string, ReactNode],
                  ]
                : []),
              [t('giftCards.from'), gift.fromName],
              [t('giftCards.message'), gift.message],
              [
                t('giftCards.delivery'),
                gift.delivery === 'email' ? gift.recipientEmail : t('issue.delivery.print'),
              ],
              [t('customers.locale'), t(`support.locale.${gift.locale}`)],
            ]}
          />
          {open && <GiftActions gift={gift} />}
        </article>
        <div className="min-w-0 space-y-6">
          {customers.length > 0 && (
            <Card title={t('giftCards.customers')}>
              {/* Hver kunde er en hel række, der fører til brugerens side. */}
              <ul className="-mx-3 space-y-1">
                {customers.map(({ person, label }) => (
                  <li key={person.id}>
                    <Link
                      to={paths.user(person.id)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-base-300/60"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-base-300">
                        <UserIcon className="size-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="sv-muted block text-[13px]">{label}</span>
                        <span className="block truncate text-[15px] font-medium">
                          {person.name ?? person.email ?? t('customers.noName')}
                        </span>
                      </span>
                      <ChevronRightIcon className="sv-muted size-[18px] shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title={t('customers.history')}>
            <ActionLog actions={gift.actions} showCustomer />
          </Card>
        </div>
      </div>
    </div>
  );
}

// Loggen over alt, vi har ændret for kunder (#86), nyeste først. Søgning og
// filtre (#113) står i adressen og filtreres i api'en.
export function ActionLogPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const area = AdminActionAreaSchema.safeParse(params.get('area')).data;
  // En handling gælder kun inden for det valgte område.
  const action = AdminActionSchema.safeParse(params.get('action')).data;
  const chosenAction = area && action && ADMIN_ACTION_AREA[action] === area ? action : undefined;
  const staff = params.get('staff') || undefined;
  const period = AdminActionPeriodSchema.safeParse(params.get('period')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminActions({
    q: q || undefined,
    area,
    action: chosenAction,
    staff,
    period,
    offset,
  });

  const setFilter = (key: string, value: string | number | undefined) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === undefined || value === '' || value === 0) next.delete(key);
      else next.set(key, String(value));
      if (key !== 'offset') next.delete('offset');
      if (key === 'area') next.delete('action');
      return next;
    });
  const filtered = Boolean(q || area || staff || period);
  const reset = () => setParams({});

  return (
    <div className="space-y-6">
      <PageHeader title={t('log.title')} lead={t('log.lead')} />
      <div className="space-y-3">
        <SearchBox
          value={q}
          label={t('log.search')}
          onSearch={(value) => setFilter('q', value)}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <LogSelect
            label={t('log.area')}
            value={area}
            onChange={(value) => setFilter('area', value)}
            options={AdminActionAreaSchema.options.map((value) => ({
              value,
              label: t(`log.area.${value}`),
            }))}
          />
          {area && (
            <LogSelect
              label={t('log.actionFilter')}
              value={chosenAction}
              onChange={(value) => setFilter('action', value)}
              options={actionsInArea(area).map((value) => ({
                value,
                label: t(`log.action.${value}`),
              }))}
            />
          )}
          <LogSelect
            label={t('log.staff')}
            value={staff}
            onChange={(value) => setFilter('staff', value)}
            options={(list.data?.staff ?? []).map((person) => ({
              value: person.id,
              label: person.name ?? person.email ?? person.id,
            }))}
          />
          <LogSelect
            label={t('log.period')}
            value={period}
            onChange={(value) => setFilter('period', value)}
            options={AdminActionPeriodSchema.options.map((value) => ({
              value,
              label: t(`log.period.${value}`),
            }))}
          />
        </div>
        {list.data && (
          <div className="flex flex-wrap items-center gap-2 text-[15px]">
            <span className="sv-muted tabular-nums">
              {list.data.total === 1
                ? t('log.countOne')
                : t('log.count', { count: list.data.total })}
            </span>
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="px-1 underline underline-offset-4 hover:opacity-80"
              >
                {t('questions.clearFilters')}
              </button>
            )}
          </div>
        )}
      </div>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (filtered && list.data.items.length === 0 ? (
          <Card>
            <div className="space-y-4 py-6 text-center">
              <p className="sv-muted">{t('log.noMatch')}</p>
              <button type="button" className={softButton} onClick={reset}>
                {t('questions.clearFilters')}
              </button>
            </div>
          </Card>
        ) : (
          <Card>
            <ActionLog actions={list.data.items} showCustomer />
          </Card>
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

/** Et filter i loggen. Den første mulighed, "Alle", fjerner filteret. */
function LogSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  onChange: (value: T | undefined) => void;
}) {
  const { t } = useI18n();
  return (
    <label className="select w-full sm:w-auto">
      <span className="label">{label}</span>
      <select
        value={value ?? ''}
        onChange={(event) => onChange((event.target.value || undefined) as T | undefined)}
      >
        <option value="">{t('log.all')}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
