import { useGiftCheckout, useGifts, useProfile } from '@storvify/api-client';
import {
  CreateGiftSchema,
  GIFT_DEFAULT_SEND_TIME,
  giftLastDeliverOn,
  GIFT_EXTRA_PAGES,
  PAGE_STEPS,
  giftSendsNow,
  giftToday,
  GIFT_NAME_MAX,
  EMAIL_MAX,
  isGiftDeliverOnValid,
  pagesPrice,
  BASE_PAGES,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useOutletContext, useSearchParams } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { CheckIcon, LockIcon, MailIcon, PrinterIcon } from '../../components/icons';
import { fieldClass, labelClass } from '../../components/ui/field';
import { FormError } from '../../components/ui/form-error';
import { DatePicker } from '../../components/ui/date-picker';
import { TimePicker } from '../../components/ui/time-picker';
import { useI18n } from '../../i18n/i18n';
import { formatDay, formatTime } from '../../lib/format-day';
import { loadGiftDraft, saveGiftDraft, type GiftDraft } from '../../lib/gift-draft';
import { formatPrice } from '../../lib/price';

type Step = 1 | 2 | 3 | 4;
type Field = 'recipientName' | 'fromName' | 'recipientEmail' | 'deliverOn' | 'deliverTime';

// Hvilket trin hvert felt hører til, så en fejl sender køberen det rigtige sted hen.
const FIELD_STEP: Record<Field, Step> = {
  recipientName: 1,
  fromName: 2,
  recipientEmail: 3,
  deliverOn: 3,
  deliverTime: 3,
};
const STEP_NAMES = [
  'gifts.buy.step1',
  'gifts.buy.step2',
  'gifts.buy.step3',
  'gifts.buy.step4',
] as const;
const INCLUDES = [
  'gifts.buy.includes1',
  'gifts.buy.includes2',
  'gifts.buy.includes3',
  'gifts.buy.includes4',
] as const;

function initialDraft(today: string): GiftDraft {
  const saved = loadGiftDraft();
  return {
    recipientName: saved.recipientName ?? '',
    fromName: saved.fromName ?? null,
    delivery: saved.delivery === 'print' ? 'print' : 'email',
    recipientEmail: saved.recipientEmail ?? '',
    // Et gammelt udkast kan have en dato, der er gået.
    deliverOn: saved.deliverOn && saved.deliverOn >= today ? saved.deliverOn : today,
    deliverTime: saved.deliverTime ?? GIFT_DEFAULT_SEND_TIME,
    copyToBuyer: saved.copyToBuyer ?? false,
    extraPages: (GIFT_EXTRA_PAGES as readonly number[]).includes(saved.extraPages ?? 0)
      ? (saved.extraPages ?? 0)
      : 0,
  };
}

// Køb af et gavekort i fire trin (designet "Gavekort - købsflow"): gaven,
// afsenderen, leveringen og betalingen, med kortet vist ved siden af. Trinnet
// står i adressen, så tilbage-knappen virker, og udkastet huskes i fanen, så
// det er der stadig, hvis køberen kommer tilbage fra Stripe uden at betale.
export function GiftBuy() {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  const { data: profile } = useProfile(session.user.id);
  const { data: gifts } = useGifts();
  const checkout = useGiftCheckout();
  const [params, setParams] = useSearchParams();
  const today = giftToday();
  const [draft, setDraft] = useState(() => initialDraft(today));
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => saveGiftDraft(draft), [draft]);

  const step = (Number(params.get('step')) || 1) as Step;
  const update = (patch: Partial<GiftDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const fromName = draft.fromName ?? profile?.name ?? '';
  const byEmail = draft.delivery === 'email';
  const input = {
    recipientName: draft.recipientName,
    fromName,
    // Kortet har altid sloganet; der skrives ingen hilsen.
    message: null,
    delivery: draft.delivery,
    recipientEmail: byEmail ? draft.recipientEmail : null,
    // En print-gave sendes ikke; datoen er bare købsdagen.
    deliverOn: byEmail ? draft.deliverOn : today,
    deliverTime: byEmail ? draft.deliverTime : GIFT_DEFAULT_SEND_TIME,
    copyToBuyer: byEmail && draft.copyToBuyer,
    extraPages: draft.extraPages,
  };
  const parsed = CreateGiftSchema.safeParse(input);
  const invalid = new Set<Field>(
    parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0] as Field),
  );
  if (byEmail && !isGiftDeliverOnValid(draft.deliverOn, today)) invalid.add('deliverOn');
  const firstInvalidStep = Math.min(4, ...[...invalid].map((field) => FIELD_STEP[field])) as Step;

  // Afsenderens navn kommer fra profilen; vent på den, før trinnene tjekkes.
  if (draft.fromName === null && !profile) return null;
  // Et trin længere fremme end det første ufærdige (fx et gammelt link) åbner det ufærdige.
  if (![1, 2, 3, 4].includes(step)) return <Navigate to="/gifts/new" replace />;
  if (step > firstInvalidStep)
    return <Navigate to={`/gifts/new?step=${firstInvalidStep}`} replace />;

  const go = (next: Step) => {
    setShowErrors(false);
    setParams({ step: String(next) });
    window.scrollTo(0, 0);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const stepFields = (Object.keys(FIELD_STEP) as Field[]).filter(
      (field) => FIELD_STEP[field] === step,
    );
    const first = stepFields.find((field) => invalid.has(field));
    if (first) {
      setShowErrors(true);
      document.getElementById(`gift-${first}`)?.focus();
      return;
    }
    if (step < 4) return go((step + 1) as Step);
    if (!parsed.success) return go(firstInvalidStep);
    checkout.mutate(parsed.data, { onSuccess: ({ url }) => window.location.assign(url) });
  };

  const errorFor = (id: Field) => {
    if (!showErrors || !invalid.has(id)) return null;
    if (id === 'recipientEmail' && draft.recipientEmail.trim()) return t('contact.emailInvalid');
    if (id === 'deliverOn') return t('gifts.buy.dateInvalid');
    if (id === 'deliverTime') return t('gifts.buy.timeInvalid');
    return t('contact.required');
  };

  const field = (
    id: Field,
    label: string,
    control: (props: object) => ReactNode,
    hint?: ReactNode,
  ) => {
    const error = errorFor(id);
    const describedBy = [hint && `gift-${id}-hint`, error && `gift-${id}-error`]
      .filter(Boolean)
      .join(' ');
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor={`gift-${id}`} className={labelClass}>
          {label}
        </label>
        {control({
          id: `gift-${id}`,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy || undefined,
        })}
        {hint && (
          <span id={`gift-${id}-hint`} className="sv-muted text-15">
            {hint}
          </span>
        )}
        {error && (
          <span id={`gift-${id}-error`} className="text-15 font-medium text-error">
            {error}
          </span>
        )}
      </div>
    );
  };

  // Grundprisen fra Stripe plus de ekstra sider, som api'en lægger til i købet.
  const base = gifts?.price ?? null;
  const priceText = base
    ? formatPrice({ ...base, amount: pagesPrice(base.amount, BASE_PAGES + draft.extraPages) }, locale)
    : null;
  const inputClass = `${fieldClass} h-[52px]`;

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <Stepper step={step} />
      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-16">
        <form onSubmit={submit} noValidate className="flex min-w-0 max-w-[620px] flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="sv-display text-34 leading-tight md:text-5xl">
              {t(`gifts.buy.title${step}`)}
            </h1>
            <p className="sv-muted text-19">{t(`gifts.buy.lead${step}`)}</p>
          </div>

          {step === 1 && (
            <>
              {field(
                'recipientName',
                t('gifts.buy.recipientName'),
                (props) => (
                  <input
                    {...props}
                    type="text"
                    value={draft.recipientName}
                    onChange={(e) => update({ recipientName: e.target.value })}
                    maxLength={GIFT_NAME_MAX}
                    className={inputClass}
                  />
                ),
                t('gifts.buy.recipientNameHint'),
              )}
              <div className="flex flex-col gap-3">
                <h2 className={labelClass}>{t('gifts.buy.includesTitle')}</h2>
                <ul className="flex flex-col gap-2.5">
                  {INCLUDES.map((key) => (
                    <li key={key} className="flex items-start gap-3 text-17">
                      <CheckIcon className="mt-1 size-5 shrink-0 text-accent" />
                      {t(key)}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {field(
                'fromName',
                t('gifts.buy.fromName'),
                (props) => (
                  <input
                    {...props}
                    type="text"
                    autoComplete="name"
                    value={fromName}
                    onChange={(e) => update({ fromName: e.target.value })}
                    maxLength={GIFT_NAME_MAX}
                    className={inputClass}
                  />
                ),
                t('gifts.buy.fromNameHint'),
              )}
            </>
          )}

          {step === 3 && (
            <>
              <fieldset className="flex flex-col gap-3">
                <legend className={`${labelClass} mb-3`}>{t('gifts.buy.delivery')}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(['email', 'print'] as const).map((delivery) => (
                    <label
                      key={delivery}
                      className="group relative flex cursor-pointer flex-col gap-3 rounded-[20px] border border-base-content/50 p-5 has-checked:border-2 has-checked:border-selected has-checked:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                    >
                      <input
                        type="radio"
                        name="delivery"
                        checked={draft.delivery === delivery}
                        onChange={() => update({ delivery })}
                        className="sr-only"
                      />
                      <span className="flex items-center justify-between">
                        {delivery === 'email' ? (
                          <MailIcon className="size-6" />
                        ) : (
                          <PrinterIcon className="size-6" />
                        )}
                        <span
                          aria-hidden="true"
                          className="size-[22px] rounded-full border-2 border-primary group-has-checked:border-[7px]"
                        />
                      </span>
                      <span className="flex flex-col gap-0.5">
                        <span className="text-lg font-bold">{t(`gifts.buy.${delivery}`)}</span>
                        <span className="sv-muted text-15">
                          {t(`gifts.buy.${delivery}Text`, { name: draft.recipientName })}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {byEmail && (
                <>
                  {field(
                    'recipientEmail',
                    t('gifts.buy.recipientEmail'),
                    (props) => (
                      <input
                        {...props}
                        type="email"
                        autoComplete="off"
                        value={draft.recipientEmail}
                        onChange={(e) => update({ recipientEmail: e.target.value })}
                        maxLength={EMAIL_MAX}
                        className={inputClass}
                      />
                    ),
                  )}
                  <div className="@container flex flex-col gap-2">
                    {/* Side om side, når feltet er bredt nok; ellers (mobil og det smalle panel) på hver sin linje, så datoen kan stå helt. */}
                    <div className="flex flex-col gap-4 @[26rem]:grid @[26rem]:grid-cols-[minmax(0,1fr)_12rem] @[26rem]:gap-3">
                      {field('deliverOn', t('gifts.buy.deliverOn'), (props) => (
                        <DatePicker
                          {...props}
                          value={draft.deliverOn}
                          min={today}
                          max={giftLastDeliverOn(today)}
                          onChange={(deliverOn) => update({ deliverOn })}
                          className={inputClass}
                        />
                      ))}
                      {field('deliverTime', t('gifts.buy.deliverTime'), (props) => (
                        <TimePicker
                          {...props}
                          value={draft.deliverTime}
                          onChange={(deliverTime) => update({ deliverTime })}
                        />
                      ))}
                    </div>
                    <span className="sv-muted text-15">{t('gifts.buy.deliverOnHint')}</span>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 text-17">
                    <input
                      type="checkbox"
                      checked={draft.copyToBuyer}
                      onChange={(e) => update({ copyToBuyer: e.target.checked })}
                      className="checkbox checkbox-primary mt-0.5"
                    />
                    {t('gifts.buy.copyToBuyer')}
                  </label>
                </>
              )}
            </>
          )}

          {step === 4 && (
            <>
              {/* Køberen kan give ekstra sider med, hvert trin for sig eller
                  begge (docs/DOMAIN.md, "Gavekort"). */}
              <fieldset className="flex flex-col gap-3">
                <legend className={`${labelClass} mb-1`}>{t('gifts.buy.length')}</legend>
                <p className="sv-muted mb-2 text-15">{t('gifts.buy.lengthHint')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PAGE_STEPS.map((pageStep) => {
                    // Trinene er 5 og 10, så summen afgør entydigt, hvilke der er valgt.
                    const chosen =
                      draft.extraPages === pageStep.pages ||
                      draft.extraPages === PAGE_STEPS.reduce((sum, s) => sum + s.pages, 0);
                    return (
                      <label
                        key={pageStep.pages}
                        className="group flex cursor-pointer items-center justify-between gap-3 rounded-[20px] border border-base-content/50 p-4 has-checked:border-2 has-checked:border-selected has-checked:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                      >
                        <input
                          type="checkbox"
                          checked={chosen}
                          onChange={() =>
                            update({
                              extraPages: draft.extraPages + (chosen ? -pageStep.pages : pageStep.pages),
                            })
                          }
                          className="sr-only"
                        />
                        <span className="flex flex-col gap-0.5">
                          <span className="text-17 font-bold">
                            {t('gifts.buy.lengthExtra', { pages: pageStep.pages })}
                          </span>
                          {base && (
                            <span className="sv-muted text-15">
                              +{formatPrice({ ...base, amount: pageStep.amount * 100 }, locale)}
                            </span>
                          )}
                        </span>
                        <span
                          aria-hidden="true"
                          className="flex size-[22px] shrink-0 items-center justify-center rounded-md border-2 border-primary group-has-checked:bg-primary group-has-checked:text-primary-content"
                        >
                          <CheckIcon className="hidden size-3.5 group-has-checked:block" />
                        </span>
                      </label>
                    );
                  })}
                </div>
                {draft.extraPages > 0 && (
                  <p className="text-15 font-bold">
                    {t('gifts.buy.lengthTotal', { pages: draft.extraPages })}
                  </p>
                )}
              </fieldset>
              <div className="flex flex-col">
                <Summary label={t('gifts.buy.summaryTo')} onEdit={() => go(1)}>
                  {draft.recipientName}
                </Summary>
                <Summary label={t('gifts.buy.summaryFrom')} onEdit={() => go(2)}>
                  {fromName}
                </Summary>
                <Summary label={t('gifts.buy.summaryDelivery')} onEdit={() => go(3)}>
                  {byEmail ? (
                    <>
                      {t('gifts.buy.summaryEmail', { email: draft.recipientEmail })}
                      <span className="sv-muted block text-15">
                        {giftSendsNow(draft.deliverOn, draft.deliverTime)
                          ? t('gifts.buy.summaryNow')
                          : t('gifts.buy.summaryWhen', {
                              date: formatDay(draft.deliverOn, locale),
                              time: formatTime(draft.deliverTime, locale),
                            })}
                      </span>
                    </>
                  ) : (
                    t('gifts.buy.print')
                  )}
                </Summary>
              </div>
              {session.user.email && (
                <div className="flex flex-col gap-2">
                  <span className={labelClass}>{t('gifts.buy.yourEmail')}</span>
                  <span className="rounded-[12px] border border-base-300 px-4 py-3 text-17">
                    {session.user.email}
                  </span>
                  <span className="sv-muted text-15">{t('gifts.buy.yourEmailHint')}</span>
                </div>
              )}
              {priceText && (
                <div className="flex items-baseline justify-between border-t border-base-300 pt-4">
                  <span className="text-lg font-bold">{t('gifts.buy.total')}</span>
                  <span className="sv-display text-28">{priceText}</span>
                </div>
              )}
              {checkout.isError && <FormError>{t('sample.checkoutError')}</FormError>}
            </>
          )}

          <div className="flex flex-col gap-2.5">
            <div className="flex gap-3">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => go((step - 1) as Step)}
                  className="btn border-0 bg-base-200 hover:bg-base-300 h-14 rounded-full px-6 text-17 font-bold"
                >
                  {t('gifts.buy.back')}
                </button>
              )}
              <button
                type="submit"
                disabled={checkout.isPending}
                className="btn btn-primary h-14 flex-1 rounded-full text-17 font-bold"
              >
                {checkout.isPending && <span className="loading loading-spinner loading-sm" />}
                {step < 4
                  ? t('gifts.buy.next')
                  : priceText
                    ? t('gifts.buy.pay', { price: priceText })
                    : t('gifts.buy.payNoPrice')}
              </button>
            </div>
            {step === 4 && (
              <span className="sv-muted flex items-center justify-center gap-1.5 text-sm">
                <LockIcon className="size-3.5" />
                {t('sample.secure')}
              </span>
            )}
          </div>
        </form>

        <aside aria-labelledby="gift-preview" className="flex flex-col gap-4 lg:sticky lg:top-8">
          <h2 id="gift-preview" className={labelClass}>
            {t('gifts.buy.preview')}
          </h2>
          <GiftCard
            recipientName={draft.recipientName.trim() || t('gifts.buy.previewName')}
            fromName={fromName.trim() || t('gifts.buy.previewName')}
            state="active"
            size="lg"
          />
          <div className="flex flex-col gap-1 rounded-box bg-base-200 p-5">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-bold">{t('gifts.buy.product')}</span>
              {priceText && <span className="font-bold">{priceText}</span>}
            </div>
            <span className="sv-muted text-15">{t('gifts.buy.validity')}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const { t } = useI18n();
  return (
    <ol
      aria-label={t('gifts.buy.steps')}
      className="flex max-w-[760px] items-center gap-2 sm:gap-3.5"
    >
      {STEP_NAMES.map((key, index) => {
        const n = index + 1;
        const done = n < step;
        return (
          <li key={key} className="contents">
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`h-0.5 min-w-3 flex-1 rounded-full ${n <= step ? 'bg-primary' : 'bg-base-300'}`}
              />
            )}
            <span
              aria-current={n === step ? 'step' : undefined}
              className={`flex items-center gap-2.5 text-base ${n === step ? 'font-bold' : n > step ? 'sv-muted font-medium' : 'font-medium'}`}
            >
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-15 ${n <= step ? 'bg-primary text-primary-content' : 'border border-base-content/50'}`}
              >
                {done ? <CheckIcon className="size-4" /> : n}
              </span>
              {/* På en smal skærm vises kun det aktuelle trins navn. */}
              <span className={n === step ? '' : 'sr-only sm:not-sr-only'}>{t(key)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Summary({
  label,
  onEdit,
  children,
}: {
  label: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-start gap-4 border-t border-base-300 py-4 last:border-b">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="sv-muted text-15">{label}</span>
        <span className="text-17 break-words">{children}</span>
      </div>
      <button type="button" onClick={onEdit} className="link shrink-0 text-15 font-bold">
        {t('gifts.buy.edit')}
      </button>
    </div>
  );
}
