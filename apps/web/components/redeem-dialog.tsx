'use client';

import {
  formatGiftCode,
  GiftCodeSchema,
  PublicGiftSchema,
  typeGiftCode,
  type Locale,
  type PublicGift,
} from '@storvify/shared';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { GiftCard, type GiftCardText } from '@/components/gift-card';
import { CloseIcon } from '@/components/icons';
import { appPaths } from '@/lib/app-paths';
import type { content } from '@/lib/content';

type RedeemText = (typeof content)['da']['redeem'];
type Found = { code: string; gift: PublicGift };

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

function formatDay(day: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'da' ? 'da-DK' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

// Indløs et gavekort uden login (docs/DOMAIN.md, "Gavekort"). Modalen ligger
// på alle landingens sider og åbner, når adressen får #indlos (#redeem på
// engelsk), så links til den er almindelige links. Den fylder hele skærmen på
// mobil og står i midten fra sm. Koden slås op i api'en uden login, og samme
// modal skifter til gavekortet med til, fra og hilsen. "Indløs gaven" går til
// gavens side i appen (/gift/{code}), som husker koden gennem opret konto
// eller login. Koden kommer aldrig i landingens adresse, så PostHog ser den ikke.
export function RedeemDialog({
  locale,
  hash,
  apiUrl,
  appUrl,
  text,
  cardText,
}: {
  locale: Locale;
  hash: string;
  apiUrl: string;
  appUrl: string;
  text: RedeemText;
  cardText: GiftCardText;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Om modalen åbnede fra et link på siden (en ny post i historikken) eller
  // med siden (fx fra storvify.dk/indlos).
  const pushed = useRef(false);
  const [typed, setTyped] = useState({ value: '', caret: 0 });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    const sync = (fromLink: boolean) => {
      const el = dialog.current;
      if (!el) return;
      const wanted = window.location.hash === `#${hash}`;
      if (wanted && !el.open) {
        pushed.current = fromLink;
        el.showModal();
        input.current?.focus();
      } else if (!wanted && el.open) {
        // Tilbage-knappen fjernede #indlos.
        el.close();
      }
    };
    sync(false);
    const onHashChange = () => sync(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [hash]);

  // Markøren bliver, hvor man skrev, selvom bindestregerne flytter teksten.
  useLayoutEffect(() => {
    const el = input.current;
    if (el && document.activeElement === el) el.setSelectionRange(typed.caret, typed.caret);
  }, [typed]);

  // Lukket med krydset, Escape eller et klik udenfor: modalen starter forfra
  // næste gang, og #indlos fjernes, så et nyt klik på et link åbner den igen.
  const onClose = () => {
    setTyped({ value: '', caret: 0 });
    setError(null);
    setPending(false);
    setFound(null);
    if (window.location.hash !== `#${hash}`) return;
    if (pushed.current) window.history.back();
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  };

  const fail = (message: string) => {
    setError(message);
    setPending(false);
    input.current?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const parsed = GiftCodeSchema.safeParse(typed.value);
    if (!parsed.success) return fail(text.invalid);
    setError(null);
    setPending(true);
    let gift: PublicGift;
    try {
      const response = await fetch(`${apiUrl}/gifts/public/${parsed.data}`);
      if (response.status === 404) return fail(text.unknown);
      if (response.status === 429) return fail(text.tooMany);
      if (!response.ok) return fail(text.error);
      gift = PublicGiftSchema.parse(await response.json());
    } catch {
      return fail(text.error);
    }
    if (gift.state === 'redeemed') return fail(text.taken);
    if (gift.state === 'cancelled') return fail(text.cancelled);
    if (gift.state === 'expired') {
      return fail(fill(text.expired, { date: formatDay(gift.expiresOn, locale) }));
    }
    setPending(false);
    setFound({ code: parsed.data, gift });
  };

  const back = () => {
    setFound(null);
    // Feltet findes først igen efter næste tegning.
    requestAnimationFrame(() => input.current?.focus());
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="redeem-title"
      onClose={onClose}
      className="modal max-sm:items-stretch"
    >
      <div className="modal-box flex flex-col gap-6 bg-base-100 p-6 text-base-content max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none max-sm:pt-[max(1.5rem,env(safe-area-inset-top))] max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8">
        {/* z-10: trinnene nedenfor animeres og lægger sig ellers over krydset. */}
        <button
          type="button"
          aria-label={text.close}
          onClick={() => dialog.current?.close()}
          className="btn btn-ghost btn-circle absolute top-3 right-3 z-10 size-11 max-sm:top-[max(0.75rem,env(safe-area-inset-top))]"
        >
          <CloseIcon className="size-6" />
        </button>

        {found ? (
          <div key="card" className="sv-reveal flex flex-col gap-6">
            <h2 id="redeem-title" className="pr-10 font-display text-[30px] leading-tight font-bold tracking-[-0.01em]">
              {text.giftTitle}
            </h2>
            <GiftCard
              text={cardText}
              toName={found.gift.recipientName}
              fromName={found.gift.fromName}
              code={formatGiftCode(found.code)}
              label={fill(text.cardLabel, { to: found.gift.recipientName, from: found.gift.fromName })}
              className="sv-reveal-card"
            />
            {found.gift.message && (
              <p className="text-xl leading-snug italic">{found.gift.message}</p>
            )}
            <p className="sv-muted text-base">
              {fill(text.validUntil, { date: formatDay(found.gift.expiresOn, locale) })}
            </p>
            <div className="flex flex-col gap-3">
              <a
                href={`${appUrl}${appPaths.gift(found.code)}?lang=${locale}&redeem=1`}
                className="btn btn-primary h-14 rounded-full border-0 text-[17px] font-bold"
              >
                {text.redeem}
              </a>
              <p className="sv-muted text-center text-base">{text.next}</p>
              <button
                type="button"
                onClick={back}
                className="btn btn-ghost h-12 self-center rounded-full border-0 text-base font-semibold"
              >
                {text.back}
              </button>
            </div>
          </div>
        ) : (
          <form key="code" onSubmit={submit} noValidate className="sv-reveal flex flex-col gap-6">
            <div className="flex flex-col gap-2 pr-10">
              <h2 id="redeem-title" className="font-display text-[30px] leading-tight font-bold tracking-[-0.01em]">
                {text.title}
              </h2>
              <p className="sv-muted text-lg">{text.lead}</p>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="redeem-code" className="text-base leading-snug font-bold">
                {text.label}
              </label>
              <input
                ref={input}
                id="redeem-code"
                type="text"
                value={typed.value}
                onChange={(event) => {
                  const el = event.target;
                  const forward = (event.nativeEvent as InputEvent).inputType === 'deleteContentForward';
                  setTyped(typeGiftCode(typed.value, el.value, el.selectionStart ?? el.value.length, forward));
                  setError(null);
                }}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'redeem-hint redeem-error' : 'redeem-hint'}
                className="sv-field font-mono text-xl tracking-[0.14em] uppercase"
              />
              <span id="redeem-hint" className="sv-muted text-base">
                {text.hint}
              </span>
              {error && (
                <span id="redeem-error" role="alert" className="text-base font-medium text-error">
                  {error}
                </span>
              )}
            </div>
            <button
              type="submit"
              // Ikke disabled: daisyUI gør en disabled knap grå. Et ekstra tryk gør ingenting.
              aria-busy={pending}
              className="btn btn-primary h-14 rounded-full border-0 text-[17px] font-bold"
            >
              {pending && <span className="loading loading-spinner loading-sm" />}
              {text.submit}
            </button>
          </form>
        )}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{text.close}</button>
      </form>
    </dialog>
  );
}
