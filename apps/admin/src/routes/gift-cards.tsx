import {
  ApiError,
  useAdminActions,
  useAdminGiftCard,
  useAdminGiftCards,
  useChangeGiftCard,
} from '@storvify/api-client';
import {
  AdminGiftSourceSchema,
  formatGiftCode,
  formatOrderNumber,
  GiftStatusSchema,
  type AdminGiftCard,
  type AdminGiftCardDetail,
} from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import {
  ActionLog,
  Facts,
  Field,
  formatDate,
  formatMoney,
  GiftStatusBadge,
  IssueGiftPanel,
} from '../components/customer-parts';
import { ChevronLeftIcon, PlusIcon } from '../components/icons';
import {
  alertClass,
  badgeClass,
  FilterChips,
  formatDateTime,
  LoadState,
  PageHeader,
  Pager,
  selectClass,
} from '../components/support-parts';
import { RowsSkeleton } from '../components/skeleton';
import { useI18n } from '../i18n/i18n';
import { SearchBox } from './customers';

// Alle gavekort, købte og udstedte (#86), nyeste først. Listen til venstre og
// det valgte til højre fra lg og op, som Henvendelser.
export function GiftCards() {
  const { t } = useI18n();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = GiftStatusSchema.safeParse(params.get('status')).data;
  const source = AdminGiftSourceSchema.safeParse(params.get('source')).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminGiftCards({ q: q || undefined, status, source, offset });
  const search = params.toString() ? `?${params}` : '';
  const [issuing, setIssuing] = useState(false);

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
        <PageHeader
          title={t('giftCards.title')}
          lead={t('giftCards.lead')}
          action={
            <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
              <PlusIcon className="size-4" />
              {t('issue.title')}
            </button>
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start">
        <section className={`min-w-0 space-y-4 ${id ? 'hidden lg:block' : ''}`}>
          <SearchBox
            value={q}
            label={t('giftCards.searchLabel')}
            onSearch={(value) => setFilter('q', value)}
          />
          <FilterChips
            label={t('giftCards.filterStatus')}
            value={status}
            onChange={(value) => setFilter('status', value)}
            options={[
              { value: undefined, label: t('giftCards.status.all') },
              ...GiftStatusSchema.options.map((value) => ({
                value,
                label: t(`giftCards.status.${value}`),
              })),
            ]}
          />
          <label className="block">
            <span className="sr-only">{t('giftCards.filterSource')}</span>
            <select
              className={selectClass}
              value={source ?? ''}
              onChange={(event) => setFilter('source', event.target.value)}
            >
              <option value="">{t('giftCards.source.all')}</option>
              {AdminGiftSourceSchema.options.map((value) => (
                <option key={value} value={value}>
                  {t(`giftCards.source.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
          {list.data &&
            (list.data.items.length === 0 ? (
              <Card>
                <p className="sv-muted py-6 text-center">{t('giftCards.empty')}</p>
              </Card>
            ) : (
              <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200">
                {list.data.items.map((gift) => (
                  <ListRow key={gift.id} gift={gift} selected={gift.id === id} search={search} />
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
        </section>

        <section className={`min-w-0 ${id ? '' : 'hidden lg:block'}`}>
          {id ? (
            <Detail key={id} id={id} search={search} />
          ) : (
            <Card>
              <p className="sv-muted py-10 text-center">{t('giftCards.select')}</p>
            </Card>
          )}
        </section>
      </div>
      {issuing && (
        <IssueGiftPanel
          prefill={{ customerId: null, name: '', email: '', locale: 'da' }}
          onClose={() => setIssuing(false)}
        />
      )}
    </div>
  );
}

function ListRow({
  gift,
  selected,
  search,
}: {
  gift: AdminGiftCard;
  selected: boolean;
  search: string;
}) {
  const { t, locale } = useI18n();
  return (
    <li>
      <Link
        to={`/gift-cards/${gift.id}${search}`}
        aria-current={selected ? 'page' : undefined}
        className="block space-y-1 px-4 py-4 hover:bg-base-300/50 aria-[current=page]:bg-base-300 aria-[current=page]:shadow-[inset_4px_0_0_var(--color-secondary)] sm:px-5"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-[15px] font-medium">
            {t('giftCards.to', { name: gift.recipientName })}
          </span>
          <span className="sv-muted shrink-0 text-[13px]">{formatDate(gift.paidAt, locale)}</span>
        </span>
        <span className="sv-muted block font-mono text-[13px] tracking-wider">
          {formatGiftCode(gift.code)}
        </span>
        <span className="flex flex-wrap gap-1.5">
          <GiftStatusBadge status={gift.status} />
          <span className={`${badgeClass} bg-base-100`}>
            {t(`giftCards.source.${gift.source}`)}
          </span>
        </span>
      </Link>
    </li>
  );
}

function Detail({ id, search }: { id: string; search: string }) {
  const { t, locale } = useI18n();
  const query = useAdminGiftCard(id);
  const gift = query.data;

  const back = (
    <Link to={`/gift-cards${search}`} className="btn btn-ghost -ml-3 lg:hidden">
      <ChevronLeftIcon className="size-4" />
      {t('giftCards.back')}
    </Link>
  );
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <div className="space-y-3">
        {back}
        <Card>
          <p>{t('giftCards.notFound')}</p>
        </Card>
      </div>
    );
  }
  if (!gift) {
    return (
      <div className="space-y-3">
        {back}
        <LoadState pending={query.isPending} error={query.error} skeleton={<RowsSkeleton />} />
      </div>
    );
  }

  const person = (p: AdminGiftCard['purchaser']) =>
    p ? (
      <Link to={`/customers/${p.id}`} className="link">
        {p.name ?? p.email}
      </Link>
    ) : null;
  const moment = (iso: string | null) => (iso ? formatDateTime(iso, locale) : null);
  const open = gift.status === 'scheduled' || gift.status === 'sent';

  return (
    <div className="space-y-3">
      {back}
      <article className="space-y-6 rounded-box border border-base-300 bg-base-200 p-5 sm:p-8">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <GiftStatusBadge status={gift.status} />
            <span className={`${badgeClass} bg-base-100`}>
              {t(`giftCards.source.${gift.source}`)}
            </span>
          </div>
          <h2 className="text-2xl font-bold leading-tight">
            {t('giftCards.to', { name: gift.recipientName })}
          </h2>
          <p className="font-mono text-[15px] tracking-wider">{formatGiftCode(gift.code)}</p>
        </header>
        <Facts
          rows={[
            [t('giftCards.number'), formatOrderNumber(gift.number)],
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
        <div className="space-y-3 border-t border-base-300 pt-6">
          <h3 className="font-bold">{t('customers.history')}</h3>
          <ActionLog actions={gift.actions} showCustomer />
        </div>
      </article>
    </div>
  );
}

// Gensend og annullér. Begge kræver en note, og annullér bekræftes en gang til.
function GiftActions({ gift }: { gift: AdminGiftCardDetail }) {
  const { t } = useI18n();
  const { resend, cancel } = useChangeGiftCard();
  const [mode, setMode] = useState<'resend' | 'cancel' | null>(null);
  const [email, setEmail] = useState(gift.recipientEmail ?? '');
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const pending = resend.isPending || cancel.isPending;
  const failed = resend.isError || cancel.isError;

  function choose(next: 'resend' | 'cancel') {
    setMode(mode === next ? null : next);
    setNote('');
    setConfirmed(false);
    resend.reset();
    cancel.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const done = { onSuccess: () => setMode(null) };
    if (mode === 'resend')
      resend.mutate(
        { id: gift.id, input: { recipientEmail: email.trim(), note: note.trim() } },
        done,
      );
    if (mode === 'cancel') cancel.mutate({ id: gift.id, input: { note: note.trim() } }, done);
  }

  return (
    <div className="space-y-4 border-t border-base-300 pt-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={mode === 'resend'}
          onClick={() => choose('resend')}
          className="btn btn-outline flex-1 sm:flex-none"
        >
          {t('giftCards.resend')}
        </button>
        <button
          type="button"
          aria-pressed={mode === 'cancel'}
          onClick={() => choose('cancel')}
          className="btn flex-1 border-base-300 bg-transparent sm:flex-none"
        >
          {t('giftCards.cancel')}
        </button>
      </div>
      {mode && (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4 sm:p-5"
        >
          <p className="text-[15px]">
            {t(mode === 'resend' ? 'giftCards.resendLead' : 'giftCards.cancelLead')}
          </p>
          {mode === 'resend' && (
            <Field label={t('issue.recipientEmail')}>
              <input
                className="input w-full"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
          )}
          <Field label={t('issue.noteRequired')}>
            <textarea
              className="textarea w-full"
              rows={2}
              required
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {mode === 'cancel' && (
            <label className="flex items-start gap-3 text-[15px]">
              <input
                type="checkbox"
                className="checkbox mt-0.5"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              {t('giftCards.cancelConfirm')}
            </label>
          )}
          {failed && <p className={alertClass}>{t('giftCards.changeError')}</p>}
          <button
            type="submit"
            disabled={pending || (mode === 'cancel' && !confirmed)}
            className={`btn ${mode === 'cancel' ? 'btn-secondary' : 'btn-primary'}`}
          >
            {t(mode === 'resend' ? 'giftCards.resendSubmit' : 'giftCards.cancelSubmit')}
          </button>
        </form>
      )}
    </div>
  );
}

// Loggen over alt, vi har ændret for kunder (#86), nyeste først.
export function ActionLogPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminActions({ offset });
  return (
    <div className="space-y-6">
      <PageHeader title={t('log.title')} lead={t('log.lead')} />
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data && (
        <Card>
          <ActionLog actions={list.data.items} showCustomer />
        </Card>
      )}
      {list.data && (
        <Pager
          offset={offset}
          total={list.data.total}
          onChange={(value) => setParams(value ? { offset: String(value) } : {})}
        />
      )}
    </div>
  );
}
