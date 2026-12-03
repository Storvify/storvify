import {
  ApiError,
  useAdminActions,
  useAdminGiftCard,
  useAdminGiftCards,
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
  type AdminGiftCard,
} from '@storvify/shared';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  Facts,
  formatDate,
  formatMoney,
  GiftActions,
  GiftStatusBadge,
  GiftTimeline,
} from '../components/customer-parts';
import {
  badgeClass,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  softButton,
} from '../components/support-parts';
import { RowsSkeleton } from '../components/skeleton';
import { UsersHeader } from '../components/users-header';
import { useI18n } from '../i18n/i18n';
import { SearchBox } from './customers';

// Fanen Gavekort under Brugere: alle gavekort, købte og udstedte (#86),
// nyeste først. Også dem, der endnu ikke hører til en bruger. En tabel fra md
// og op, rækker på mobil; et gavekort åbnes på sin egen side.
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
            className="inline-flex rounded-full border border-base-300 bg-base-200 p-1"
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
            <div className="hidden overflow-x-auto rounded-box border border-base-300 bg-base-200 md:block">
              <table className="table text-[15px] tabular-nums">
                <thead>
                  <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                    <th scope="col" className="pl-6 font-medium">
                      {t('giftCards.code')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('giftCards.toColumn')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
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
                      <td className="pl-6 whitespace-nowrap">
                        {/* Linket dækker hele rækken (after:inset-0 på den relative række). */}
                        <Link
                          to={`/users/gift-cards/${gift.id}`}
                          className={`font-mono font-bold tracking-wider after:absolute after:inset-0 ${gift.status === 'cancelled' ? 'line-through' : ''}`}
                        >
                          {formatGiftCode(gift.code)}
                        </Link>
                      </td>
                      <td className="max-w-48 truncate pl-8">{gift.recipientName}</td>
                      <td className="max-w-56 truncate pl-8">{giver(gift)}</td>
                      <td className="pl-8">
                        <OriginBadge gift={gift} />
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
            <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200 md:hidden">
              {list.data.items.map((gift) => (
                <li key={gift.id}>
                  <Link
                    to={`/users/gift-cards/${gift.id}`}
                    className="block space-y-1.5 px-4 py-4 hover:bg-base-300/50"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[15px] font-bold">
                        {t('giftCards.to', { name: gift.recipientName })}
                      </span>
                      <span className="sv-muted shrink-0 font-mono text-[13px] tracking-wider">
                        {formatGiftCode(gift.code)}
                      </span>
                    </span>
                    <span className="sv-muted block truncate text-[13px]">
                      {t('giftCards.fromName', { name: giver(gift) })}
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <StatusBadge gift={gift} />
                      <OriginBadge gift={gift} />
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

/** "Udstedt · Kompensation" med kant, "Købt · SV-1060" med fyld. */
function OriginBadge({ gift }: { gift: AdminGiftCard }) {
  const { t } = useI18n();
  return gift.source === 'issued' ? (
    <span className={`${badgeClass} border border-base-content/60 font-medium`}>
      {[t('giftCards.source.issued'), gift.issueReason && t(`issue.reason.${gift.issueReason}`)]
        .filter(Boolean)
        .join(' · ')}
    </span>
  ) : (
    <span className={`${badgeClass} bg-base-300`}>
      {t('giftCards.source.purchased')} · {formatOrderNumber(gift.number)}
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
  return gift.status === 'scheduled' || gift.status === 'sent' ? (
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

  const crumbs = (
    <nav aria-label={t('customers.breadcrumb')} className="flex items-center gap-2 text-[15px]">
      <Link to="/users/gift-cards" className="link link-hover sv-muted">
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
  if (query.error instanceof ApiError && query.error.status === 404) {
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

  const person = (p: AdminGiftCard['purchaser']) =>
    p ? (
      <Link to={`/users/${p.id}`} className="link">
        {p.name ?? p.email}
      </Link>
    ) : null;
  const moment = (iso: string | null) => (iso ? formatDateTime(iso, locale) : null);
  const open = gift.status === 'scheduled' || gift.status === 'sent';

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
          {open && (
            <span className={`${badgeClass} bg-base-300`}>
              {t('giftCards.validUntilDate', { date: formatDate(gift.expiresOn, locale) })}
            </span>
          )}
        </div>
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
        <article className="min-w-0 space-y-6 rounded-box border border-base-300 bg-base-200 p-5 sm:p-7">
          <GiftTimeline gift={gift} />
          <Facts
            rows={[
              [
                gift.source === 'issued' ? t('giftCards.issuedFor') : t('giftCards.purchaser'),
                gift.source === 'issued'
                  ? gift.issueReason && t(`issue.reason.${gift.issueReason}`)
                  : person(gift.purchaser),
              ],
              [
                t('giftCards.amount'),
                gift.amount !== null && gift.currency
                  ? formatMoney(gift.amount, gift.currency, locale)
                  : t('giftCards.free'),
              ],
              [t('giftCards.from'), gift.fromName],
              [t('giftCards.message'), gift.message],
              [
                t('giftCards.delivery'),
                gift.delivery === 'email' ? gift.recipientEmail : t('issue.delivery.print'),
              ],
              [t('giftCards.extraPages'), String(gift.extraPages)],
              [t('customers.locale'), t(`support.locale.${gift.locale}`)],
              [t('giftCards.paidAt'), moment(gift.paidAt)],
              [t('giftCards.sentAt'), moment(gift.sentAt)],
              [t('giftCards.openedAt'), moment(gift.openedAt)],
              [
                t('giftCards.redeemedAt'),
                gift.redeemedAt && (
                  <>
                    {moment(gift.redeemedAt)} · {person(gift.redeemedBy)}
                  </>
                ),
              ],
              [t('giftCards.cancelledAt'), moment(gift.cancelledAt)],
              [t('giftCards.expiresOn'), formatDate(gift.expiresOn, locale)],
            ]}
          />
          {open && <GiftActions gift={gift} />}
        </article>
        <Card title={t('customers.history')}>
          <ActionLog actions={gift.actions} showCustomer />
        </Card>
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
