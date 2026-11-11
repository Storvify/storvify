import { useGiftCheckout, useGifts, useProfile } from '@storvify/api-client';
import { CreateGiftSchema, GIFT_MAX_DAYS_AHEAD, GIFT_MESSAGE_MAX, giftToday, type Gift } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { CircleCheckIcon, GiftIcon, LockIcon } from '../../components/icons';
import { fieldClass, labelClass } from '../../components/support/support-page';
import { useI18n } from '../../i18n/i18n';
import { formatPrice } from '../../lib/price';

type Field = 'recipientName' | 'recipientEmail' | 'fromName' | 'message' | 'deliverOn';

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatDay(day: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

// Gaver: køb et gavebevis på en bog, og se dem, man har købt (docs/DOMAIN.md,
// "Gavekort"). Modtageren får koden på mail på den valgte dato, og køberen
// kan også printe beviset. Stripe sender kvitteringen.
export function Gifts() {
  const { t } = useI18n();
  const { data } = useGifts();
  const [params] = useSearchParams();

  return (
    <div className="flex flex-col gap-10 md:gap-14">
      <section className="flex flex-col gap-2">
        <h1 className="sv-display text-[34px] leading-tight md:text-5xl">{t('nav.gifts')}</h1>
        <p className="sv-muted max-w-[640px] text-[17px]">{t('gifts.lead')}</p>
      </section>

      {params.get('paid') === '1' && (
        <div role="status" className="flex items-start gap-4 rounded-box bg-base-200 px-5 py-6 md:px-8">
          <CircleCheckIcon className="size-8 shrink-0 text-primary" />
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold leading-tight">{t('gifts.paidTitle')}</h2>
            <p className="sv-muted text-17">{t('gifts.paidText')}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-16">
        <GiftForm price={data?.price ?? null} />
        <section aria-labelledby="gifts-mine" className="flex flex-col gap-4">
          <h2 id="gifts-mine" className="text-2xl font-bold leading-tight">
            {t('gifts.mine')}
          </h2>
          {data && data.gifts.length === 0 && <p className="sv-muted text-17">{t('gifts.none')}</p>}
          {data?.gifts.map((gift) => <GiftRow key={gift.id} gift={gift} />)}
        </section>
      </div>
    </div>
  );
}

function GiftForm({ price }: { price: { amount: number; currency: string } | null }) {
  const { locale, t } = useI18n();
  const session = useOutletContext<Session>();
  const { data: profile } = useProfile(session.user.id);
  const checkout = useGiftCheckout();
  const today = giftToday();
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [fromName, setFromName] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [deliverOn, setDeliverOn] = useState(today);
  const [showErrors, setShowErrors] = useState(false);

  const input = {
    recipientName,
    recipientEmail,
    fromName: fromName ?? profile?.name ?? '',
    message: message.trim() ? message : null,
    delivery: 'email' as const,
    deliverOn,
    copyToBuyer: false,
  };
  const parsed = CreateGiftSchema.safeParse(input);
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0] as Field));
  const errorFor = (id: Field) => {
    if (!showErrors || !invalid.has(id)) return null;
    return id === 'recipientEmail' && recipientEmail.trim() ? t('contact.emailInvalid') : t('contact.required');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.success) {
      setShowErrors(true);
      const first = (['recipientName', 'recipientEmail', 'fromName', 'deliverOn'] as const).find((id) => invalid.has(id));
      if (first) document.getElementById(`gift-${first}`)?.focus();
      return;
    }
    checkout.mutate(parsed.data, { onSuccess: ({ url }) => window.location.assign(url) });
  };

  const field = (id: Field, label: string, control: (props: object) => ReactNode, hint?: string) => {
    const error = errorFor(id);
    const describedBy = [hint && `gift-${id}-hint`, error && `gift-${id}-error`].filter(Boolean).join(' ');
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor={`gift-${id}`} className={labelClass}>
          {label}
        </label>
        {control({ id: `gift-${id}`, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy || undefined })}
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
  const priceText = price && formatPrice(price, locale);

  return (
    <form onSubmit={submit} noValidate aria-labelledby="gifts-buy" className="flex min-w-0 flex-col gap-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="gifts-buy" className="text-2xl font-bold leading-tight">
          {t('gifts.buyTitle')}
        </h2>
        {priceText && <span className="sv-display text-2xl leading-none">{priceText}</span>}
      </div>
      {field('recipientName', t('gifts.recipientName'), (props) => (
        <input {...props} type="text" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} maxLength={80} className={`${fieldClass} h-[52px]`} />
      ))}
      {field(
        'recipientEmail',
        t('gifts.recipientEmail'),
        (props) => (
          <input {...props} type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} maxLength={254} className={`${fieldClass} h-[52px]`} />
        ),
        t('gifts.recipientEmailHint'),
      )}
      {field(
        'deliverOn',
        t('gifts.deliverOn'),
        (props) => (
          <input
            {...props}
            type="date"
            value={deliverOn}
            min={today}
            max={addDays(today, GIFT_MAX_DAYS_AHEAD)}
            onChange={(e) => setDeliverOn(e.target.value)}
            className={`${fieldClass} h-[52px]`}
          />
        ),
        t('gifts.deliverOnHint'),
      )}
      {field('fromName', t('gifts.fromName'), (props) => (
        <input {...props} type="text" autoComplete="name" value={input.fromName} onChange={(e) => setFromName(e.target.value)} maxLength={80} className={`${fieldClass} h-[52px]`} />
      ))}
      {field('message', t('gifts.message'), (props) => (
        <textarea {...props} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={GIFT_MESSAGE_MAX} rows={4} className={`${fieldClass} py-3`} />
      ))}
      <div className="flex flex-col gap-2.5">
        {checkout.isError && <FormError>{t('sample.checkoutError')}</FormError>}
        <button type="submit" disabled={checkout.isPending} className="btn btn-primary btn-lg h-15 w-full rounded-full text-lg font-bold">
          {checkout.isPending && <span className="loading loading-spinner loading-sm" />}
          {priceText ? t('gifts.buy', { price: priceText }) : t('gifts.buyNoPrice')}
        </button>
        <span className="sv-muted flex items-center justify-center gap-1.5 text-sm">
          <LockIcon className="size-3.5" />
          {t('sample.secure')}
        </span>
      </div>
    </form>
  );
}

function GiftRow({ gift }: { gift: Gift }) {
  const { locale, t } = useI18n();
  const status = {
    scheduled: t('gifts.status.scheduled', { email: gift.recipientEmail ?? '', date: formatDay(gift.deliverOn, locale) }),
    sent: t('gifts.status.sent', { email: gift.recipientEmail ?? '' }),
    redeemed: t('gifts.status.redeemed'),
    expired: t('gifts.status.expired', { date: formatDay(gift.expiresOn, locale) }),
  }[gift.status];
  return (
    <article className="flex items-center gap-4 rounded-box border border-base-300 px-5 py-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-base-200">
        <GiftIcon className="size-5 text-primary" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="truncate text-17 font-bold">{t('gifts.to', { name: gift.recipientName })}</h3>
        <p className="sv-muted text-15">{status}</p>
      </div>
      <Link to={`/gifts/${gift.id}`} className="btn btn-outline h-11 shrink-0 px-4 text-base">
        {t('gifts.show')}
      </Link>
    </article>
  );
}
