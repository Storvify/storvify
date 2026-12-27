import { useAdminGiftPrice, useChangeGiftCard, useGrantCredit } from '@storvify/api-client';
import {
  GIFT_NAME_MAX,
  ADMIN_NOTE_MAX,
  BASE_PAGES,
  ISSUED_GIFT_EXTRA_PAGES_MAX,
  PAGE_STEPS,
  GIFT_MESSAGE_MAX,
  GRANT_CREDIT_MAX_KR,
  GiftIssueReasonSchema,
  giftLastDeliverOn,
  giftTimeNow,
  giftToday,
  giftMail,
  type AdminActionEntry,
  type AdminTarget,
  type AdminGiftCard,
  type GiftDelivery,
  type GiftIssueReason,
  type GiftStatus,
  type Locale,
} from '@storvify/shared';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { Spaced } from './spaced';
import { useScrollLock } from '../lib/use-scroll-lock';
import { DatePicker } from './date-picker';
import { TimePicker } from './time-picker';
import { CloseIcon, EyeIcon, GiftIcon, MinusIcon, PlusIcon, SearchIcon } from './icons';
import { alertClass, badgeClass, chipClass, formatDateTime, softButton } from './support-parts';
import { paths } from '../lib/paths';
import { formatDate, formatMoney } from '../lib/format';

// Fælles stykker til Kunder, Gavekort og Log (#86).

// Status med flade og tekst, som i Henvendelser.
const giftBadge: Record<GiftStatus, string> = {
  scheduled: 'bg-base-300',
  sent: 'bg-primary text-primary-content',
  redeemed: 'bg-secondary text-secondary-content',
  expired: 'border border-line sv-muted',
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

// Hvor en handling i loggen fører hen. Feedback og AI-spørgsmål har ingen side pr. række,
// og en bog ses hos kunden.
const targetPath: Record<AdminTarget, (id: string, customerId?: string) => string> = {
  gift_card: (id) => paths.giftCard(id),
  customer: (id) => paths.user(id),
  refund: () => paths.refunds,
  support_thread: (id) => paths.contactRequest(id),
  feedback: () => paths.feedback,
  question: () => paths.questions,
  follow_up_report: () => paths.followUps,
  chapter_report: () => paths.chapterReports,
  follow_up_thresholds: () => paths.followUps,
  book: (_id, customerId) => (customerId ? paths.user(customerId) : paths.users),
};

/** Loggen over handlinger, nyeste først. Det, der blev ændret, og kunden er links. */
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
    <ul className="divide-y divide-line">
      {actions.map((action) => (
        <li key={action.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
            <Link to={targetPath[action.targetType](action.targetId, action.customer?.id)} className="link font-medium">
              {t(`log.action.${action.action}`)}
              {action.threadNumber !== null && ` #${action.threadNumber}`}
            </Link>
            <span className="sv-muted text-[13px]">{formatDateTime(action.createdAt, locale)}</span>
          </p>
          <p className="sv-muted text-[15px]">
            <Spaced>
              {t('log.by', { name: action.staff ?? t('log.deletedStaff') })}
              {action.reason && t(`issue.reason.${action.reason}`)}
              {showCustomer && action.customer && (
                <Link to={paths.user(action.customer.id)} className="link">
                  {action.customer.name ?? action.customer.email}
                </Link>
              )}
            </Spaced>
          </p>
          {action.note && <p className="text-[15px]">{action.note}</p>}
        </li>
      ))}
    </ul>
  );
}

type IssuePrefill = {
  customerId: string | null;
  name: string;
  email: string;
  locale: Locale;
};

const inputClass = 'input w-full';

// Afsenderen på et udstedt gavekort uden et andet navn (som standarden i IssueGiftSchema).
const GIFT_SENDER = 'Storvify';

/**
 * Udsted et gavekort uden betaling (#86). En dialog midt på skærmen, et ark
 * fra bunden på mobil. Grunden vælges først, fordi en test ændrer formularen:
 * en testbruger får gavekortet fra Storvify uden hilsen. Gaven sendes ved
 * workerens næste runde og gælder som et købt.
 */
// Forhåndsvisningen har en eksempelkode; den rigtige laves først, når gavekortet udstedes.
const PREVIEW_CODE = 'ABCDEFGHJKLM';

export function IssueGiftPanel({
  prefill,
  onClose,
}: {
  prefill: IssuePrefill;
  onClose: () => void;
}) {
  const { t, locale: uiLocale } = useI18n();
  const { issue } = useChangeGiftCard();
  const navigate = useNavigate();

  const [recipientName, setRecipientName] = useState(prefill.name);
  const [recipientEmail, setRecipientEmail] = useState(prefill.email);
  const [fromName, setFromName] = useState(GIFT_SENDER);
  const [message, setMessage] = useState('');
  const [delivery, setDelivery] = useState<GiftDelivery>('email');
  // Mailen sendes med det samme, medmindre der trykkes Planlæg.
  const today = giftToday();
  const [scheduled, setScheduled] = useState(false);
  // Planlæg starter på næste hele time (dansk tid); efter kl. 23 er det kl. 00 i morgen.
  const [nextHour] = useState(() => {
    const hour = Number(giftTimeNow().slice(0, 2)) + 1;
    if (hour < 24) return { on: today, time: `${String(hour).padStart(2, '0')}:00` };
    const tomorrow = new Date(`${today}T12:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return { on: tomorrow.toISOString().slice(0, 10), time: '00:00' };
  });
  const [deliverOn, setDeliverOn] = useState(nextHour.on);
  const [deliverTime, setDeliverTime] = useState(nextHour.time);
  const [locale, setLocale] = useState<Locale>(prefill.locale);
  // Grundprisen fra Stripe. Mangler den, vises kun det ekstra.
  const basePrice = useAdminGiftPrice().data ?? null;
  // Antal af hvert trin i PAGE_STEPS (+5 og +10 sider).
  const [stepCounts, setStepCounts] = useState<number[]>(() => PAGE_STEPS.map(() => 0));
  const extraPages = PAGE_STEPS.reduce((sum, step, i) => sum + step.pages * stepCounts[i]!, 0);
  const extraValue = PAGE_STEPS.reduce((sum, step, i) => sum + step.amount * stepCounts[i]!, 0);
  const changeStep = (i: number, by: number) =>
    setStepCounts((counts) => counts.map((count, j) => (j === i ? Math.max(0, count + by) : count)));
  // To +5 er dyrere end én +10, så det foreslås at bytte.
  const [small, big] = PAGE_STEPS;
  const ratio = big.pages / small.pages;
  const cheaper = stepCounts[0]! >= ratio && small.amount * ratio > big.amount;
  const [reason, setReason] = useState<GiftIssueReason>('compensation');
  const [note, setNote] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const test = reason === 'test';

  // Er der ændret noget, spørges der, før arket lukkes, så et halvt udfyldt
  // gavekort ikke forsvinder ved et klik ved siden af eller på Escape.
  const dirty =
    recipientName !== prefill.name ||
    recipientEmail !== prefill.email ||
    fromName !== GIFT_SENDER ||
    message !== '' ||
    delivery !== 'email' ||
    scheduled ||
    locale !== prefill.locale ||
    extraPages !== 0 ||
    reason !== 'compensation' ||
    note !== '';
  const requestClose = () => (dirty ? setConfirmingLeave(true) : onClose());
  useScrollLock();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      // Escape i spørgsmålet betyder "bliv".
      if (confirmingLeave) setConfirmingLeave(false);
      else if (dirty) setConfirmingLeave(true);
      else onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, dirty, confirmingLeave]);
  const sender = test ? GIFT_SENDER : fromName.trim() || GIFT_SENDER;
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
        schedule: delivery === 'email' && scheduled ? { deliverOn, deliverTime } : null,
      },
      // Det nye gavekort åbnes, så koden kan gives videre.
      {
        onSuccess: (gift) => {
          onClose();
          navigate(paths.giftCard(gift.id));
        },
      },
    );
  }

  const segment =
    'flex-1 h-10 rounded-full px-4 text-[15px] text-(--muted) transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="presentation"
    >
      <div className="sv-overlay absolute inset-0" onClick={requestClose} />
      <form
        onSubmit={submit}
        // Et tomt felt skal kunne ses, også når mailen vises.
        onInvalidCapture={() => setPreviewing(false)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-line bg-base-200 shadow-(--shadow-sheet) sm:max-w-2xl sm:rounded-box"
      >
        {/* Mens mailen vises, er der kun mailen og knappen tilbage; titlen står kun for skærmlæsere. */}
        {previewing ? (
          <h2 id="issue-title" className="sr-only">
            {t('issue.title')}
          </h2>
        ) : (
          <header className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
            <div className="space-y-1">
              <h2 id="issue-title" className="text-2xl font-bold">
                {t('issue.title')}
              </h2>
              <p className="sv-muted text-[15px]">{t('issue.lead')}</p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label={t('editor.close')}
              className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
            >
              <CloseIcon className="size-5" />
            </button>
          </header>
        )}

        {previewing && (
          <div className="flex-1 overflow-hidden px-5 py-6 sm:px-8">
            <iframe
              title={t('issue.preview')}
              // Uden scripts og uden klik videre: mailen skal kun ses.
              sandbox=""
              className="h-[60dvh] w-full rounded-xl border border-line bg-white"
              srcDoc={
                giftMail({
                  id: '',
                  code: PREVIEW_CODE,
                  recipientName: recipientName.trim() || t('issue.recipientName'),
                  fromName: sender,
                  message: greeting,
                  locale,
                  extraPages,
                  paidAt: null,
                  issueReason: reason,
                }).html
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
                maxLength={GIFT_NAME_MAX}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </Field>
            {!test && (
              <Field label={t('issue.fromName')}>
                <input
                  className={inputClass}
                  maxLength={GIFT_NAME_MAX}
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                />
              </Field>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="space-y-1.5">
              <legend className="pb-1.5 text-[15px] font-medium">{t('issue.delivery')}</legend>
              <div className="flex rounded-full bg-base-100 p-1">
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
          {delivery === 'email' && (
            <fieldset className="space-y-3">
              <legend className="pb-1.5 text-[15px] font-medium">{t('issue.when')}</legend>
              <div className="flex rounded-full bg-base-100 p-1 sm:max-w-[calc(50%-0.5rem)]">
                {([false, true] as const).map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    aria-pressed={scheduled === value}
                    onClick={() => setScheduled(value)}
                    className={segment}
                  >
                    {t(value ? 'issue.when.schedule' : 'issue.when.now')}
                  </button>
                ))}
              </div>
              {scheduled && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('issue.deliverOn')}>
                    <DatePicker
                      value={deliverOn}
                      min={today}
                      max={giftLastDeliverOn(today)}
                      onChange={setDeliverOn}
                    />
                  </Field>
                  <Field label={t('issue.deliverTime')}>
                    <TimePicker value={deliverTime} onChange={setDeliverTime} />
                  </Field>
                </div>
              )}
            </fieldset>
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

          {/* Ekstra sider bygges op af trinene (+5 og +10 til købets priser),
              så mange gange man vil, op til grænsen. Gavekortet er kredit, så
              værdien vokser med. Er to små trin dyrere end ét stort, foreslås
              det store. */}
          <fieldset className="space-y-2">
            <legend className="flex w-full items-baseline justify-between pb-1 text-[15px] font-medium">
              {t('issue.extraPages')}
              <span className="sv-muted text-[13px] font-normal">
                {t('issue.extraPagesMax', { count: ISSUED_GIFT_EXTRA_PAGES_MAX })}
              </span>
            </legend>
            <div className="divide-y divide-line rounded-[var(--radius-input)] border border-[var(--sv-field-border)]">
              {PAGE_STEPS.map((step, i) => (
                <div key={step.pages} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="flex flex-col">
                    <span className="text-[15px] font-medium">{t('issue.pages', { count: step.pages })}</span>
                    <span className="sv-muted text-[13px] tabular-nums">
                      {formatMoney(step.amount * 100, 'dkk', uiLocale)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={stepCounts[i] === 0}
                      onClick={() => changeStep(i, -1)}
                      aria-label={t('issue.pagesLess', { count: step.pages })}
                      className="btn btn-circle btn-ghost btn-sm"
                    >
                      <MinusIcon className="size-4" />
                    </button>
                    <span className="w-8 text-center text-[15px] font-bold tabular-nums" aria-live="polite">
                      {stepCounts[i]}
                    </span>
                    <button
                      type="button"
                      disabled={extraPages + step.pages > ISSUED_GIFT_EXTRA_PAGES_MAX}
                      onClick={() => changeStep(i, 1)}
                      aria-label={t('issue.pagesMore', { count: step.pages })}
                      className="btn btn-circle btn-ghost btn-sm"
                    >
                      <PlusIcon className="size-4" />
                    </button>
                  </span>
                </div>
              ))}
            </div>
            {/* Den samlede værdi: bogen (grundprisen fra Stripe, BASE_PAGES sider) plus de ekstra sider. */}
            <div className="flex items-baseline justify-between gap-3 rounded-xl bg-base-300 px-4 py-3">
              <Spaced className="text-[15px]">
                {t('issue.pagesTotal')}
                {t('issue.pagesTotalCount', { pages: BASE_PAGES + extraPages })}
              </Spaced>
              <span className="text-lg font-bold tabular-nums">
                {basePrice
                  ? formatMoney(basePrice.amount + extraValue * 100, basePrice.currency, uiLocale)
                  : `+${formatMoney(extraValue * 100, 'dkk', uiLocale)}`}
              </span>
            </div>
            {cheaper && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-base-300 px-4 py-2.5 text-[15px]">
                {t('issue.pagesCheaper', { small: small.pages, big: big.pages, ratio })}
                <button
                  type="button"
                  onClick={() => setStepCounts([stepCounts[0]! - ratio, stepCounts[1]! + 1])}
                  className="font-medium underline underline-offset-4 hover:opacity-80"
                >
                  {t('issue.pagesSwap', { big: big.pages })}
                </button>
              </p>
            )}
          </fieldset>

          <Field label={t('issue.note')}>
            <textarea
              className="textarea w-full"
              rows={2}
              maxLength={ADMIN_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {issue.isError && <p className={alertClass}>{t('issue.error')}</p>}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-8">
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
          {/* Mens mailen vises, kan man kun gå tilbage; udsted og annullér står på formularen. */}
          {!previewing && (
            <>
              <button type="button" onClick={requestClose} className="btn btn-ghost">
                {t('issue.cancel')}
              </button>
              <button type="submit" disabled={issue.isPending} className="btn btn-primary">
                <GiftIcon className="size-[18px]" />
                {t(delivery === 'print' ? 'issue.submit' : scheduled ? 'issue.submitSchedule' : 'issue.submitSend')}
              </button>
            </>
          )}
        </footer>

        {confirmingLeave && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-t-box bg-base-200/85 p-6 backdrop-blur-[2px] sm:rounded-box">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="issue-leave-title"
              aria-describedby="issue-leave-text"
              className="w-full max-w-sm space-y-4 rounded-box border border-line bg-base-100 p-6 shadow-(--shadow-sheet)"
            >
              <div className="space-y-1.5">
                <h3 id="issue-leave-title" className="text-lg font-bold">
                  {t('issue.leaveTitle')}
                </h3>
                <p id="issue-leave-text" className="sv-muted text-[15px]">
                  {t('issue.leaveText')}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="btn btn-ghost">
                  {t('issue.leave')}
                </button>
                {/* "Bliv" har fokus, så Enter ikke smider arbejdet væk. */}
                <button type="button" autoFocus onClick={() => setConfirmingLeave(false)} className="btn btn-primary">
                  {t('issue.stay')}
                </button>
              </div>
            </div>
          </div>
        )}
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
    <div className="space-y-4 border-t border-line pt-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={mode === 'resend'}
          onClick={() => choose('resend')}
          className={`${softButton} flex-1 sm:flex-none`}
        >
          {t('giftCards.resend')}
        </button>
        <button
          type="button"
          aria-pressed={mode === 'cancel'}
          onClick={() => choose('cancel')}
          className="btn btn-ghost flex-1 sm:flex-none"
        >
          {t('giftCards.cancel')}
        </button>
      </div>
      {mode && (
        <form
          onSubmit={submit}
          className="space-y-4 rounded-box border border-line bg-base-100 p-4 sm:p-5"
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
              maxLength={ADMIN_NOTE_MAX}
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

type TimelineStep = {
  key: string;
  label: string;
  when: string | null;
  note?: React.ReactNode;
  done: boolean;
};

/**
 * Gavekortets forløb som lodret tidslinje: købt eller udstedt, sendt (eller
 * hvornår det sendes), åbnet, indløst og udløb. Trin, der er sket, har en fyldt
 * prik; trin, der mangler, er tomme og stiplede. Det seneste trin står med fed,
 * og før mailen er sendt er det det planlagte tidspunkt. Et annulleret eller
 * udløbet gavekort slutter dér og viser ikke de trin, der manglede.
 */
export function GiftTimeline({ gift }: { gift: AdminGiftCard }) {
  const { t, locale } = useI18n();
  const moment = (iso: string) => formatDateTime(iso, locale);
  // Dansk tid, som køberen valgte den.
  const planned = t('giftCards.dateAtTime', {
    date: formatDate(gift.deliverOn, locale),
    time: gift.deliverTime,
  });

  let steps: TimelineStep[] = [
    {
      key: 'paid',
      label: t(gift.source === 'issued' ? 'giftCards.step.issued' : 'giftCards.step.bought'),
      when: moment(gift.paidAt),
      done: true,
    },
  ];
  // En print-gave sendes aldrig; køberen giver den selv.
  if (gift.delivery === 'email') {
    steps.push(
      gift.sentAt
        ? {
            key: 'sent',
            label: t('giftCards.sentAt'),
            when: moment(gift.sentAt),
            note: t('giftCards.plannedFor', { date: planned }),
            done: true,
          }
        : {
            key: 'sends',
            label: t('giftCards.step.sends'),
            when: planned,
            note: gift.recipientEmail,
            done: false,
          },
    );
  }
  steps.push(
    {
      key: 'opened',
      label: t('giftCards.openedAt'),
      when: gift.openedAt && moment(gift.openedAt),
      done: Boolean(gift.openedAt),
    },
    {
      key: 'redeemed',
      label: t('giftCards.redeemedAt'),
      when: gift.redeemedAt && moment(gift.redeemedAt),
      note: gift.redeemedBy && (
        <Link to={paths.user(gift.redeemedBy.id)} className="link">
          {gift.redeemedBy.name ?? gift.redeemedBy.email}
        </Link>
      ),
      done: Boolean(gift.redeemedAt),
    },
  );
  if (gift.cancelledAt) {
    steps = steps.filter((step) => step.done);
    steps.push({
      key: 'cancelled',
      label: t('giftCards.cancelledAt'),
      when: moment(gift.cancelledAt),
      done: true,
    });
  } else if (gift.status === 'expired') {
    steps = steps.filter((step) => step.done);
    steps.push({
      key: 'expired',
      label: t('giftCards.step.expired'),
      when: formatDate(gift.expiresOn, locale),
      done: true,
    });
  } else if (!gift.redeemedAt) {
    steps.push({
      key: 'expires',
      label: t('giftCards.expiresOn'),
      when: formatDate(gift.expiresOn, locale),
      done: false,
    });
  }

  const current =
    gift.status === 'scheduled'
      ? steps.findIndex((step) => step.key === 'sends')
      : steps.reduce((last, step, index) => (step.done ? index : last), 0);

  return (
    <ol aria-label={t('giftCards.timeline')} className="text-[15px]">
      {steps.map((step, index) => {
        const next = steps[index + 1];
        const isCurrent = index === current;
        return (
          <li
            key={step.key}
            aria-current={isCurrent ? 'step' : undefined}
            className="relative grid grid-cols-[0.75rem_minmax(0,1fr)_auto] gap-x-3 pb-4 last:pb-0"
          >
            {next && (
              <span
                aria-hidden
                className={`absolute top-5 bottom-0 left-[5px] border-l-[1.5px] ${
                  next.done ? 'border-base-content/40' : 'border-dashed border-base-content/25'
                }`}
              />
            )}
            <span
              aria-hidden
              className={`mt-1.5 size-3 rounded-full ${
                step.done
                  ? 'bg-base-content'
                  : isCurrent
                    ? 'border-[1.5px] border-base-content'
                    : 'border-[1.5px] border-base-content/30'
              }`}
            />
            <span className={`min-w-0 ${isCurrent ? 'font-bold' : step.done ? '' : 'sv-muted'}`}>
              {step.label}
              {step.note && (
                <span className="sv-muted block truncate text-[13px] font-normal">{step.note}</span>
              )}
            </span>
            <span
              className={`pt-0.5 text-right text-[13px] whitespace-nowrap tabular-nums ${
                isCurrent ? '' : 'sv-muted'
              }`}
            >
              {step.when ?? '–'}
            </span>
          </li>
        );
      })}
    </ol>
  );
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
  const [text, setText] = useState(value);
  // Følger med, når søgningen ændres udefra (nulstil, tilbage-knappen), men
  // ikke når det bare er ens egen tekst, der er kommet med i adressen.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    if (value !== text.trim()) setText(value);
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Søger, når man holder en kort pause i skrivningen. Ingen knap og ingen Enter.
  function change(next: string) {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(next.trim()), 300);
  }
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()}>
      <label className="input w-full sm:max-w-md">
        <SearchIcon className="size-4 opacity-60" />
        <span className="sr-only">{label}</span>
        <input
          type="search"
          value={text}
          placeholder={label}
          onChange={(event) => change(event.target.value)}
        />
      </label>
    </form>
  );
}

/** Et nøgletal øverst på brugerens og gavekortets side. Et tomt tal står dæmpet. */
export function KeyFigure({
  label,
  empty = false,
  children,
}: {
  label: string;
  empty?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-box border border-line bg-base-200 px-5 py-4">
      <dt className="sv-muted text-[13px] uppercase tracking-[0.08em]">{label}</dt>
      <dd
        className={`mt-1 break-words text-2xl font-bold tabular-nums ${empty ? 'sv-muted' : ''}`}
      >
        {children}
      </dd>
    </div>
  );
}

/**
 * Tildel kredit direkte på kundens konto (docs/DOMAIN.md, "Kredit"). Kun en
 * superadmin ser knappen; api'en afgør det. Intet gavekort og ingen mail.
 */
export function GrantCreditPanel({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { t } = useI18n();
  const grant = useGrantCredit(customerId);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState<GiftIssueReason>('compensation');
  const [note, setNote] = useState('');
  useScrollLock();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit(event: FormEvent) {
    event.preventDefault();
    grant.mutate({ amount: Number(amount), reason, note: note.trim() || null }, { onSuccess: onClose });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="credit-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-line bg-base-200 shadow-(--shadow-sheet) sm:max-w-2xl sm:rounded-box"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <div className="space-y-1">
            <h2 id="credit-title" className="text-2xl font-bold">
              {t('credit.title')}
            </h2>
            <p className="sv-muted text-[15px]">{t('credit.lead')}</p>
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
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-8">
          <Field label={t('credit.amount')}>
            <input
              className={inputClass}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={GRANT_CREDIT_MAX_KR}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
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
            <p className="sv-muted text-[15px]">{t(reason === 'test' ? 'credit.validTest' : 'credit.valid')}</p>
          </fieldset>
          <Field label={t('issue.note')}>
            <textarea
              className="textarea w-full"
              rows={2}
              maxLength={ADMIN_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          {grant.isError && <p className={alertClass}>{t('credit.error')}</p>}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-8">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            {t('issue.cancel')}
          </button>
          <button type="submit" disabled={grant.isPending} className="btn btn-primary">
            {t('credit.submit')}
          </button>
        </footer>
      </form>
    </div>
  );
}
