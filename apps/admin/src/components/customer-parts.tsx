import { useChangeGiftCard } from '@storvify/api-client';
import {
  GIFT_EXTRA_PAGES,
  GIFT_MESSAGE_MAX,
  GiftIssueReasonSchema,
  giftMail,
  type AdminActionEntry,
  type AdminGiftCard,
  type GiftDelivery,
  type GiftIssueReason,
  type GiftStatus,
  type Locale,
} from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { CloseIcon, EyeIcon, GiftIcon, HistoryIcon } from './icons';
import { alertClass, badgeClass, chipClass, formatDateTime } from './support-parts';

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
            <Link to={`/users/gift-cards/${action.targetId}`} className="link font-medium">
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
                <Link to={`/users/${action.customer.id}`} className="link">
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
 * Udsted et gavekort uden betaling (#86). En dialog midt på skærmen, et ark
 * fra bunden på mobil. Grunden vælges først, fordi en test ændrer formularen:
 * en testbruger får gavekortet fra Storvify uden hilsen. Gaven sendes ved
 * workerens næste runde og gælder som et købt.
 */
// Forhåndsvisningen har en eksempelkode; den rigtige laves først, når gavekortet udstedes.
const PREVIEW_CODE = 'ABCDEFGHJKLM';
const PREVIEW_APP_URL = 'https://my.storvify.com';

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
  const [previewing, setPreviewing] = useState(false);
  const test = reason === 'test';
  const sender = test ? 'Storvify' : fromName.trim() || 'Storvify';
  const greeting = test ? null : message.trim() || null;

  function submit(event: FormEvent) {
    event.preventDefault();
    issue.mutate(
      {
        customerId: prefill.customerId,
        recipientName: recipientName.trim(),
        recipientEmail: delivery === 'email' ? recipientEmail.trim() : null,
        fromName: sender,
        message: greeting,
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
          navigate(`/users/gift-cards/${gift.id}`);
        },
      },
    );
  }

  const segment =
    'flex-1 h-10 rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="presentation"
    >
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={submit}
        // Et tomt felt skal kunne ses, også når mailen vises.
        onInvalidCapture={() => setPreviewing(false)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-base-300 bg-base-200 shadow-[0_25px_50px_-12px_var(--sv-shadow)] sm:max-w-2xl sm:rounded-box"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <div className="space-y-1">
            <h2 id="issue-title" className="text-2xl font-bold">
              {t('issue.title')}
            </h2>
            <p className="sv-muted text-[15px]">{t('issue.lead')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        {previewing && (
          <div className="flex-1 overflow-hidden px-5 py-6 sm:px-8">
            <iframe
              title={t('issue.preview')}
              // Uden scripts og uden klik videre: mailen skal kun ses.
              sandbox=""
              className="h-[60dvh] w-full rounded-xl border border-base-300 bg-white"
              srcDoc={
                giftMail(
                  {
                    id: '',
                    code: PREVIEW_CODE,
                    recipientName: recipientName.trim() || t('issue.recipientName'),
                    fromName: sender,
                    message: greeting,
                    locale,
                    extraPages,
                    paidAt: null,
                    issueReason: reason,
                  },
                  PREVIEW_APP_URL,
                ).html
              }
            />
          </div>
        )}
        <div
          className={`flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-8 ${previewing ? 'hidden' : ''}`}
        >
          <fieldset className="space-y-2">
            <legend className="pb-2 text-[15px] font-medium">{t('issue.reason')}</legend>
            <div className="flex flex-wrap gap-2">
              {GiftIssueReasonSchema.options.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={reason === value}
                  onClick={() => setReason(value)}
                  className={chipClass}
                >
                  {t(`issue.reason.${value}`)}
                </button>
              ))}
            </div>
            {test && <p className="sv-muted text-[15px]">{t('issue.testHint')}</p>}
          </fieldset>

          <div className={`grid gap-4 ${test ? '' : 'sm:grid-cols-2'}`}>
            <Field label={t('issue.recipientName')}>
              <input
                className={inputClass}
                required
                maxLength={80}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </Field>
            {!test && (
              <Field label={t('issue.fromName')}>
                <input
                  className={inputClass}
                  maxLength={80}
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                />
              </Field>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="space-y-1.5">
              <legend className="pb-1.5 text-[15px] font-medium">{t('issue.delivery')}</legend>
              <div className="flex rounded-full border border-base-300 bg-base-100 p-1">
                {(['email', 'print'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={delivery === value}
                    onClick={() => setDelivery(value)}
                    className={segment}
                  >
                    {t(`issue.delivery.${value}`)}
                  </button>
                ))}
              </div>
            </fieldset>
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
          </div>
          {delivery === 'email' ? (
            <Field label={t('issue.recipientEmail')}>
              <input
                className={inputClass}
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </Field>
          ) : (
            <p className="sv-muted text-[15px]">{t('issue.printHint')}</p>
          )}

          {!test && (
            <Field
              label={t('issue.message')}
              hint={t('issue.chars', { count: message.length, max: GIFT_MESSAGE_MAX })}
            >
              <textarea
                className="textarea w-full"
                rows={3}
                maxLength={GIFT_MESSAGE_MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </Field>
          )}

          <Field label={t('issue.extraPages')}>
            <select
              className="select w-full sm:w-1/2"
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

          <Field label={t(reason === 'other' ? 'issue.noteRequired' : 'issue.note')}>
            <textarea
              className="textarea w-full"
              rows={2}
              maxLength={500}
              required={reason === 'other'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>

          <p className="flex items-start gap-2.5 rounded-xl bg-base-300 px-4 py-3 text-[15px]">
            <HistoryIcon className="mt-0.5 size-[18px] shrink-0" />
            {t('issue.logHint')}
          </p>
          {issue.isError && <p className={alertClass}>{t('issue.error')}</p>}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-base-300 px-5 py-4 sm:px-8">
          {delivery === 'email' && (
            <button
              type="button"
              onClick={() => setPreviewing(!previewing)}
              className="btn btn-ghost mr-auto"
            >
              {!previewing && <EyeIcon className="size-[18px]" />}
              {t(previewing ? 'issue.backToForm' : 'issue.preview')}
            </button>
          )}
          <button type="button" onClick={onClose} className="btn btn-ghost">
            {t('issue.cancel')}
          </button>
          <button type="submit" disabled={issue.isPending} className="btn btn-primary">
            <GiftIcon className="size-[18px]" />
            {t(delivery === 'email' ? 'issue.submitSend' : 'issue.submit')}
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

// Gensend og annullér. Begge kræver en note, og annullér bekræftes en gang til.
export function GiftActions({ gift }: { gift: AdminGiftCard }) {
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

/**
 * Gavekortets vej: købt eller udstedt, sendt, åbnet og indløst. Det seneste
 * trin, der er nået, står fremhævet; trin, der mangler, er stiplede.
 */
export function GiftTimeline({ gift }: { gift: AdminGiftCard }) {
  const { t, locale } = useI18n();
  const steps = [
    {
      label: t(gift.source === 'issued' ? 'giftCards.step.issued' : 'giftCards.step.bought'),
      at: gift.paidAt,
    },
    { label: t('giftCards.sentAt'), at: gift.sentAt },
    { label: t('giftCards.openedAt'), at: gift.openedAt },
    { label: t('giftCards.redeemedAt'), at: gift.redeemedAt },
  ];
  let last = 0;
  steps.forEach((step, index) => {
    if (step.at) last = index;
  });
  return (
    <ol aria-label={t('giftCards.timeline')} className="flex flex-wrap gap-2">
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={`${badgeClass} h-8 px-3 ${
            index === last
              ? 'bg-base-content font-medium text-base-100'
              : step.at
                ? 'bg-base-300'
                : 'sv-muted border border-dashed border-base-300'
          }`}
        >
          {step.at ? `${step.label} ${formatDate(step.at, locale)}` : step.label}
        </li>
      ))}
    </ol>
  );
}
