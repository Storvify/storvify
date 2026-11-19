import { useChangeGiftCard } from '@storvify/api-client';
import {
  GIFT_EXTRA_PAGES,
  GIFT_MESSAGE_MAX,
  GiftIssueReasonSchema,
  type AdminActionEntry,
  type GiftDelivery,
  type GiftIssueReason,
  type GiftStatus,
  type Locale,
} from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { CloseIcon } from './icons';
import { alertClass, badgeClass, formatDateTime } from './support-parts';

// Fælles stykker til Kunder, Gavekort og Log (#86).

/** Beløb i mindste enhed (øre), fx "499,00 kr.". */
export function formatMoney(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
}

// Status med flade og tekst, som i Henvendelser.
const giftBadge: Record<GiftStatus, string> = {
  scheduled: 'bg-base-300',
  sent: 'bg-primary text-primary-content',
  redeemed: 'bg-secondary text-secondary-content',
  expired: 'border border-base-300 sv-muted',
  cancelled: 'border border-dashed border-base-content',
};

export function GiftStatusBadge({ status }: { status: GiftStatus }) {
  const { t } = useI18n();
  return (
    <span className={`${badgeClass} ${giftBadge[status]}`}>{t(`giftCards.status.${status}`)}</span>
  );
}

/** En definitionsliste: etiket til venstre for værdien, når der er plads, ellers over den. */
export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <div className="@container">
      <dl className="grid gap-x-6 gap-y-1 text-[15px] @md:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] @md:gap-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="sv-muted">{label}</dt>
            <dd className="mb-2 min-w-0 break-words @md:mb-0">{value ?? '–'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Loggen over handlinger, nyeste først. Gavekortet og kunden er links. */
export function ActionLog({
  actions,
  showCustomer = false,
}: {
  actions: AdminActionEntry[];
  showCustomer?: boolean;
}) {
  const { t, locale } = useI18n();
  if (actions.length === 0) return <p className="sv-muted text-[15px]">{t('log.empty')}</p>;
  return (
    <ul className="divide-y divide-base-300">
      {actions.map((action) => (
        <li key={action.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
            <Link to={`/gift-cards/${action.targetId}`} className="link font-medium">
              {t(`log.action.${action.action}`)}
            </Link>
            <span className="sv-muted text-[13px]">{formatDateTime(action.createdAt, locale)}</span>
          </p>
          <p className="sv-muted text-[15px]">
            {t('log.by', { name: action.staff ?? t('log.deletedStaff') })}
            {action.reason && ` · ${t(`issue.reason.${action.reason}`)}`}
            {showCustomer && action.customer && (
              <>
                {' · '}
                <Link to={`/customers/${action.customer.id}`} className="link">
                  {action.customer.name ?? action.customer.email}
                </Link>
              </>
            )}
          </p>
          {action.note && <p className="text-[15px]">{action.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export type IssuePrefill = {
  customerId: string | null;
  name: string;
  email: string;
  locale: Locale;
};

const inputClass = 'input w-full';

/**
 * Udsted et gavekort uden betaling (#86). Sidepanel som spørgsmålseditoren.
 * Gaven sendes ved workerens næste runde og gælder som et købt.
 */
export function IssueGiftPanel({
  prefill,
  onClose,
}: {
  prefill: IssuePrefill;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { issue } = useChangeGiftCard();
  const navigate = useNavigate();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [recipientName, setRecipientName] = useState(prefill.name);
  const [recipientEmail, setRecipientEmail] = useState(prefill.email);
  const [fromName, setFromName] = useState('Storvify');
  const [message, setMessage] = useState('');
  const [delivery, setDelivery] = useState<GiftDelivery>('email');
  const [locale, setLocale] = useState<Locale>(prefill.locale);
  const [extraPages, setExtraPages] = useState(0);
  const [reason, setReason] = useState<GiftIssueReason>('compensation');
  const [note, setNote] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    issue.mutate(
      {
        customerId: prefill.customerId,
        recipientName: recipientName.trim(),
        recipientEmail: delivery === 'email' ? recipientEmail.trim() : null,
        fromName: fromName.trim() || 'Storvify',
        message: message.trim() || null,
        delivery,
        locale,
        extraPages,
        reason,
        note: note.trim() || null,
      },
      // Det nye gavekort åbnes, så koden kan gives videre.
      {
        onSuccess: (gift) => {
          onClose();
          navigate(`/gift-cards/${gift.id}`);
        },
      },
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-title"
        className="relative flex h-full w-full max-w-xl flex-col bg-base-100 shadow-[-24px_0_48px_-16px_var(--sv-shadow)]"
      >
        <header className="flex items-center justify-between border-b border-base-300 px-5 py-4 sm:px-7">
          <h2 id="issue-title" className="text-[22px] font-bold">
            {t('issue.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle border-0 bg-base-200 hover:bg-base-300"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-7">
          <p className="sv-muted text-[15px]">{t('issue.lead')}</p>
          <Field label={t('issue.recipientName')}>
            <input
              className={inputClass}
              required
              maxLength={80}
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
            />
          </Field>
          <Field label={t('issue.delivery')}>
            <select
              className="select w-full"
              value={delivery}
              onChange={(e) => setDelivery(e.target.value as GiftDelivery)}
            >
              <option value="email">{t('issue.delivery.email')}</option>
              <option value="print">{t('issue.delivery.print')}</option>
            </select>
          </Field>
          {delivery === 'email' && (
            <Field label={t('issue.recipientEmail')}>
              <input
                className={inputClass}
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </Field>
          )}
          <Field label={t('issue.fromName')}>
            <input
              className={inputClass}
              maxLength={80}
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
            />
          </Field>
          <Field
            label={t('issue.message')}
            hint={t('issue.chars', { count: message.length, max: GIFT_MESSAGE_MAX })}
          >
            <input
              className={inputClass}
              maxLength={GIFT_MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t('issue.locale')}>
              <select
                className="select w-full"
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
              >
                <option value="da">{t('support.locale.da')}</option>
                <option value="en">{t('support.locale.en')}</option>
              </select>
            </Field>
            <Field label={t('issue.extraPages')}>
              <select
                className="select w-full"
                value={extraPages}
                onChange={(e) => setExtraPages(Number(e.target.value))}
              >
                {GIFT_EXTRA_PAGES.map((pages) => (
                  <option key={pages} value={pages}>
                    {pages === 0 ? t('issue.noExtraPages') : t('issue.pages', { count: pages })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t('issue.reason')}>
            <select
              className="select w-full"
              value={reason}
              onChange={(e) => setReason(e.target.value as GiftIssueReason)}
            >
              {GiftIssueReasonSchema.options.map((value) => (
                <option key={value} value={value}>
                  {t(`issue.reason.${value}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(reason === 'other' ? 'issue.noteRequired' : 'issue.note')}>
            <textarea
              className="textarea w-full"
              rows={3}
              maxLength={500}
              required={reason === 'other'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {issue.isError && <p className={alertClass}>{t('issue.error')}</p>}
        </div>

        <footer className="flex gap-2 border-t border-base-300 px-5 py-4 sm:px-7">
          <button
            type="submit"
            disabled={issue.isPending}
            className="btn btn-primary flex-1 sm:flex-none"
          >
            {t('issue.submit')}
          </button>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            {t('issue.cancel')}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-baseline justify-between text-[15px] font-medium">
        {label}
        {hint && <span className="sv-muted text-[13px] font-normal tabular-nums">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
