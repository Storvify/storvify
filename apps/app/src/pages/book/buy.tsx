import { useBook, useBookSample, useCheckout, useWaiveWithdrawal } from '@storvify/api-client';
import {
  BASE_PAGES,
  pagesPrice,
  PAGE_STEP,
  formatPrice,
  type BookCoverColor,
  type BookSample,
  type LegalDoc,
} from '@storvify/shared';
import {
  CheckoutElementsProvider,
  ExpressCheckoutElement,
  PaymentElement,
  useCheckoutElements,
} from '@stripe/react-stripe-js/checkout';
// pure: Stripe.js hentes først, når loadStripe kaldes, så scriptet kun
// kører på betalingssiden (PROJECT.md).
import type { Stripe } from '@stripe/stripe-js';
import { loadStripe } from '@stripe/stripe-js/pure';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { ENV } from 'varlock/env';
import { FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import { FormError } from '../../components/ui/form-error';
import { LegalModal } from '../../components/ui/legal-modal';
import { GiftIcon, LockIcon } from '../../components/icons';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../../components/ui/spaced';
import { Logo } from '../../components/ui/logo';
import { useDarkTheme } from '../../lib/theme';
import { bookPath } from '../../lib/paths';

// Betalingssiden (designet "Smagsprøve og køb", Betaling): længden vælges
// mellem bogtypens og den anbefalede, kreditten fra et gavekort trækkes fra,
// og resten betales her med Stripes Payment Element. Har brugeren kredit, står
// den i en boks med en kontakt, som brugeren selv slår til. Dækker kreditten
// det hele, er der intet at betale med Stripe, kun en knap samme sted. Betalt markeres bogen
// kun af webhooken (eller af api'en, når kreditten betalte det hele), og
// smagsprøven (?paid=1) venter på den.
export function Buy() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const sample = useBookSample(id);

  if (isPending || sample.isPending) return <LoadingScreen />;
  if (error || sample.error) return <Navigate to={bookPath(id)} replace />;
  if (sample.data.paid) return <Navigate to={bookPath(id, 'sample')} replace />;

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar
        to={bookPath(id, 'sample')}
        label={t('buy.back')}
        width={STORY_WIDTH}
        // Logoet og "Betaling" på én linje i midten, så man kan se, hvem man
        // betaler til, og hvor man er.
        title={
          <span className="inline-flex items-center gap-3">
            <Logo className="block h-6 sm:h-7" />
            <span aria-hidden className="h-5 w-px bg-base-300" />
            <span>{t('buy.title')}</span>
          </span>
        }
        action={
          <span className="inline-flex items-center gap-1.5 text-[15px] sv-muted">
            <LockIcon className="size-4" />
            <span className="max-sm:sr-only">{t('buy.secureShort')}</span>
          </span>
        }
      />
      <main
        className={`mx-auto flex w-full flex-1 flex-col px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-12 lg:pb-24 ${STORY_WIDTH}`}
      >
        <BuyForm id={id} title={book.title} cover={book.coverColor} locale={book.locale} sample={sample.data} />
      </main>
    </div>
  );
}

function BuyForm({
  id,
  title,
  cover,
  locale,
  sample,
}: {
  id: string;
  title: string;
  cover: BookCoverColor;
  locale: string;
  sample: BookSample;
}) {
  const { t } = useI18n();
  // Bogtypens længde, og den anbefalede, som er mindst den.
  const min = sample.pages;
  const recommended = Math.max(min, sample.recommendedPages);
  const options: number[] = [];
  for (let pages = min; pages <= recommended; pages += PAGE_STEP) options.push(pages);
  const [pages, setPages] = useState(recommended);
  const [useCredit, setUseCredit] = useState(false);
  // Fluebenet om fortrydelsesret. Står i BuyForm, så det ikke nulstilles,
  // når gavekortet slås til eller fra.
  const [waived, setWaived] = useState(false);
  const base = sample.basePrice;
  if (!base) return <FormError>{t('sample.checkoutError')}</FormError>;

  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, locale);
  const total = pagesPrice(base.amount, pages);
  const covered = useCredit ? Math.min(sample.credit, total) : 0;
  const due = total - covered;
  const lines = [
    { label: t('buy.base', { pages: BASE_PAGES }), amount: money(base.amount) },
    ...(pages > BASE_PAGES
      ? [{ label: t('buy.extra', { pages: pages - BASE_PAGES }), amount: money(total - base.amount) }]
      : []),
    ...(covered > 0 ? [{ label: t('buy.gift'), amount: `−${money(covered)}`, credit: true }] : []),
  ];

  return (
    // På mobil står bogen og oversigten lige under overskriften, før længde,
    // gavekort og betaling: sektionen er "contents", og rækkefølgen sættes med
    // order. Fra lg står oversigten i sin egen spalte til højre, under
    // overskriften, så den flugter med det første valg (længde, gavekort eller
    // betaling).
    <div className="flex flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-x-20 lg:gap-y-7">
      <header className="sv-step-in flex flex-col gap-2.5">
        <h2 className="sv-display text-center text-[32px] leading-tight lg:text-left lg:text-[44px]">
          {t('buy.eyebrow')}
        </h2>
      </header>
      <section className="contents lg:col-start-1 lg:row-start-2 lg:flex lg:flex-col lg:gap-7">

        {/* Er der kun én længde, er der intet at vælge. */}
        {options.length > 1 && (
          <fieldset className="flex flex-col gap-3.5 max-lg:order-2">
            <legend className="mb-1.5 flex flex-col gap-1.5">
              <span className="text-xl font-bold">{t('buy.lengthTitle')}</span>
              <span className="text-base text-pretty sv-muted">
                {t('buy.lengthLead', { pages: recommended })}
              </span>
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 sm:gap-3">
              {options.map((option) => (
                <label
                  key={option}
                  className={`flex min-h-14 cursor-pointer items-center gap-2.5 rounded-2xl px-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 sm:min-h-24 sm:flex-col sm:items-start sm:justify-center sm:gap-1 ${
                    option === pages
                      ? 'bg-primary text-primary-content'
                      : 'bg-base-200 hover:bg-base-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="pages"
                    value={option}
                    checked={option === pages}
                    onChange={() => setPages(option)}
                    className="sr-only"
                  />
                  <span className="text-[17px] font-bold">{t('buy.pages', { pages: option })}</span>
                  {option === recommended && (
                    <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-content">
                      {t('buy.recommended')}
                    </span>
                  )}
                  <span className="ml-auto text-base sm:ml-0 sm:text-[15px]">
                    {money(pagesPrice(base.amount, option))}
                  </span>
                </label>
              ))}
            </div>
            <p className="text-sm text-pretty sv-muted">{t('buy.lengthNote')}</p>
          </fieldset>
        )}

        {sample.credit > 0 && (
          <GiftBox
            className="max-lg:order-2"
            amount={money(sample.credit)}
            checked={useCredit}
            onChange={setUseCredit}
            note={
              !useCredit
                ? t('buy.giftOff')
                : due > 0
                  ? t('buy.partial')
                  : sample.credit > total
                    ? `${t('buy.giftCovers')} ${t('buy.giftLeft', { amount: money(sample.credit - total) })}`
                    : t('buy.giftCovers')
            }
          />
        )}

        <div className="max-lg:order-2">
          {due === 0 ? (
            <UseGift key="gift" id={id} pages={pages} waived={waived} onWaive={setWaived} />
          ) : (
            <Payment
              id={id}
              pages={pages}
              useCredit={useCredit}
              due={money(due)}
              locale={locale}
              waived={waived}
              onWaive={setWaived}
            />
          )}
        </div>
      </section>

      <aside className="order-1 flex flex-col gap-6 rounded-3xl lg:order-none lg:col-start-2 lg:row-start-2 border border-base-300 bg-base-200 p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <div
            aria-hidden
            className={`flex h-[100px] w-[72px] shrink-0 flex-col justify-end rounded-[3px_8px_8px_3px] border-l-[5px] sv-cover-${cover} p-2`}
          >
            <span className="flex gap-1">
              <span className="size-1 rounded-full bg-(--sv-dot-1)" />
              <span className="size-1 rounded-full bg-(--sv-dot-2)" />
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-xl font-bold">{title}</span>
            <Spaced className="text-[15px] sv-muted">
              {t('buy.pages', { pages })}
              {t('buy.withAudio')}
            </Spaced>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-base-300 pt-5">
          {lines.map((line) => (
            <div key={line.label} className="flex items-baseline justify-between gap-3 text-base">
              <span>{line.label}</span>
              <span className={'credit' in line ? 'font-bold text-success' : 'font-medium'}>
                {line.amount}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 border-t border-base-300 pt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-lg font-bold">{t('buy.due')}</span>
            <span className="text-[26px] font-bold">{money(due)}</span>
          </div>
          {/* Prisen er inkl. 25 % moms, så momsen er en femtedel af beløbet. */}
          <span className="text-sm sv-muted">
            {due > 0 ? t('buy.vatAmount', { vat: money(Math.round(due / 5)) }) : t('buy.vat')}
          </span>
        </div>
        <TermsNote />
      </aside>
    </div>
  );
}

// Kreditten fra et gavekort. Brugeren slår den selv til; så trækkes den fra
// prisen, og ellers bliver den stående til en anden bog. Hele rækken er
// kontaktens label, så man kan trykke hvor som helst på den.
function GiftBox({
  className,
  amount,
  checked,
  onChange,
  note,
}: {
  className: string;
  amount: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  note: string;
}) {
  const { t } = useI18n();
  return (
    <label
      className={`${className} grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-3xl p-5 transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-y-0.5 sm:p-6 ${
        checked ? 'bg-base-300' : 'bg-base-200 hover:bg-base-300'
      }`}
    >
      {/* På mobil står titlen i fuld bredde og kontakten ved siden af
          "Slå det til …". Fra sm: ikon, tekst og kontakt på én række. */}
      <span className="row-span-2 flex size-12 shrink-0 items-center justify-center rounded-full bg-base-100 max-sm:hidden">
        <GiftIcon className="size-[22px]" />
      </span>
      <span className="col-span-2 flex items-center gap-2 text-[17px] font-bold sm:col-span-1 sm:self-end sm:text-lg">
        <GiftIcon className="size-[18px] shrink-0 sm:hidden" />
        {t('buy.giftHave', { amount })}
      </span>
      <span className="text-[15px] text-pretty sv-muted sm:col-start-2 sm:self-start">{note}</span>
      <input
        type="checkbox"
        role="switch"
        aria-label={t('buy.giftUse')}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="toggle toggle-primary shrink-0 sm:toggle-lg sm:col-start-3 sm:row-span-2 sm:row-start-1"
      />
    </label>
  );
}

// Kreditten dækker det hele: api'en betaler med den og sender tilbage til
// smagsprøven, der viser, at bogen er låst op.
function UseGift({
  id,
  pages,
  waived,
  onWaive,
}: {
  id: string;
  pages: number;
  waived: boolean;
  onWaive: (waived: boolean) => void;
}) {
  const { t } = useI18n();
  const checkout = useCheckout(id);
  return (
    <div className="sv-step-in flex flex-col gap-3.5">
      <Waiver checked={waived} onChange={onWaive} />
      {checkout.isError && <FormError>{t('sample.checkoutError')}</FormError>}
      <button
        type="button"
        disabled={checkout.isPending || !waived}
        onClick={() =>
          checkout.mutate(
            { pages, useCredit: true, waiveWithdrawal: true },
            { onSuccess: ({ url }) => window.location.assign(url) },
          )
        }
        className="btn btn-secondary btn-lg h-15 rounded-full border-0 text-lg font-bold"
      >
        {checkout.isPending && <span className="loading loading-spinner loading-sm" />}
        {t('buy.useGift')}
      </button>
    </div>
  );
}

// Afkaldet på fortrydelsesretten (forbrugeraftaleloven § 18, stk. 2, nr. 13):
// et flueben, der ikke er sat fra start, lige over knappen. Knappen kan ikke
// trykkes, før det er sat. Ordren gemmer tidspunktet, og
// ordrebekræftelsen gentager det (docs/DOMAIN.md). Linket åbner vilkårene ved
// afsnittet om fortrydelsesret; det står uden for label, så et tryk på det ikke
// sætter fluebenet. Teksten fylder spaltens bredde, så den med linket står på
// to linjer på desktop.
function Waiver({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const { t } = useI18n();
  const [reading, setReading] = useState(false);
  return (
    <div className="flex items-start gap-3 text-[15px] leading-snug text-pretty">
      <input
        id="buy-waiver"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="checkbox checkbox-primary mt-0.5 shrink-0"
      />
      <p>
        <label htmlFor="buy-waiver" className="cursor-pointer">
          {t('buy.waiver')}
        </label>{' '}
        <button type="button" className="link" onClick={() => setReading(true)}>
          {t('buy.waiverLink')}
        </button>
      </p>
      {reading && <LegalModal doc="terms" section="withdrawal" onClose={() => setReading(false)} />}
    </div>
  );
}

// Vilkårene står i oversigten. Fortrydelsesretten står ved fluebenet.
function TermsNote() {
  const { t } = useI18n();
  const [doc, setDoc] = useState<LegalDoc | null>(null);
  return (
    <>
      <p className="border-t border-base-300 pt-5 text-sm text-pretty sv-muted">
        {t('buy.termsBefore')}{' '}
        <button type="button" className="link" onClick={() => setDoc('terms')}>
          {t('buy.termsLink')}
        </button>
        {t('buy.termsAfter')}
      </p>
      {doc && <LegalModal doc={doc} onClose={() => setDoc(null)} />}
    </>
  );
}

// Stripe.js hentes én gang, første gang betalingen vises.
let stripe: Promise<Stripe | null> | null = null;
function stripeFor(locale: string) {
  stripe ??= loadStripe(ENV.STRIPE_PUBLISHABLE_KEY, { locale: locale === 'da' ? 'da' : 'en' });
  return stripe;
}

// Payment Element med Stripes Checkout-session for den valgte længde og
// kredit. Ændres en af dem, laves en ny session med det nye beløb; api'en
// stopper den gamle, hvis den holdt på kredit.
function Payment({
  id,
  pages,
  useCredit,
  due,
  locale,
  waived,
  onWaive,
}: {
  id: string;
  pages: number;
  useCredit: boolean;
  due: string;
  locale: string;
  waived: boolean;
  onWaive: (waived: boolean) => void;
}) {
  const { t } = useI18n();
  const checkout = useCheckout(id);
  // Sessionen hører til én længde og ét valg af kredit; skiftes de, laves en
  // ny. Nøglen er et promise, så Stripe går i gang med felterne, mens api'en
  // stadig laver sessionen. n giver hver session sine egne felter.
  const key = `${pages}:${useCredit}`;
  const [session, setSession] = useState<{
    key: string;
    n: number;
    secret: Promise<string>;
  } | null>(null);
  const { mutateAsync } = checkout;
  const dark = useDarkTheme();
  // Den første session laves med det samme; først ved skift venter vi.
  const made = useRef(0);

  // Stripe.js hentes, mens sessionen laves, i stedet for bagefter. Det er
  // stadig kun her på betalingssiden.
  useEffect(() => {
    void stripeFor(locale);
  }, [locale]);

  useEffect(() => {
    // Ved skift venter vi et øjeblik, så hurtige skift mellem længder ikke
    // laver en session for hver.
    const timer = setTimeout(
      () => {
        const secret = mutateAsync({ pages, useCredit, embedded: true }).then(
          ({ clientSecret }) => {
            if (!clientSecret) throw new Error('No client secret');
            return clientSecret;
          },
        );
        // Fejler kaldet, viser siden fejlen (checkout.isError eller Stripes egen).
        secret.catch(() => undefined);
        made.current += 1;
        setSession({ key: `${pages}:${useCredit}`, n: made.current, secret });
      },
      made.current > 0 ? 300 : 0,
    );
    return () => clearTimeout(timer);
  }, [pages, useCredit, mutateAsync]);

  if (checkout.isError) return <FormError>{t('sample.checkoutError')}</FormError>;
  if (session?.key !== key) return <PaymentSkeleton due={due} waived={waived} onWaive={onWaive} />;
  return (
    // Skiftes temaet, tegnes felterne igen i det nye.
    <CheckoutElementsProvider
      key={`${session.n}:${dark}`}
      stripe={stripeFor(locale)}
      options={{ clientSecret: session.secret, elementsOptions: { appearance: appearance(dark) } }}
    >
      <PayForm id={id} due={due} waived={waived} onWaive={onWaive} />
    </CheckoutElementsProvider>
  );
}

// Står, mens Stripe henter felterne: fire rækker i samme højde som Stripes
// betalingsmetoder, så siden ikke hopper, når de kommer. Fluebenet og
// "Betal" står der allerede; knappen kan først trykkes, når felterne er klar.
function PaymentSkeleton({
  due,
  waived,
  onWaive,
}: {
  due: string;
  waived: boolean;
  onWaive: (waived: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-6">
      <div aria-busy className="flex flex-col gap-2">
        <span className="sr-only" role="status">
          {t('buy.loading')}
        </span>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} aria-hidden className="skeleton h-[55px] rounded-xl" />
        ))}
      </div>
      <PayFooter
        due={due}
        waived={waived}
        onWaive={onWaive}
        ready={false}
        busy={false}
        error={null}
      />
    </div>
  );
}

// Fluebenet, en evt. fejl og "Betal" under felterne, også mens de hentes.
function PayFooter({
  due,
  waived,
  onWaive,
  ready,
  busy,
  error,
}: {
  due: string;
  waived: boolean;
  onWaive: (waived: boolean) => void;
  ready: boolean;
  busy: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  return (
    <>
      <Waiver checked={waived} onChange={onWaive} />
      {error && <FormError>{error}</FormError>}
      <div className="flex flex-col gap-3.5">
        <button
          type="submit"
          disabled={!ready || busy || !waived}
          className="btn btn-secondary btn-lg h-15 rounded-full border-0 text-lg font-bold transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          {busy && <span className="loading loading-spinner loading-sm" />}
          {t('buy.pay', { amount: due })}
        </button>
        <p className="flex items-center justify-center gap-2 text-center text-sm text-pretty sv-muted">
          <LockIcon className="size-4 shrink-0" />
          {t('buy.secure')}
        </p>
      </div>
    </>
  );
}

// Stripes felter i Storvifys farver. Stripe kan ikke læse CSS-variabler, så
// temaets farver hentes fra siden, når felterne tegnes: felterne har samme
// flade som oversigten, med bordeaux i lys og dæmpet creme i mørk.
function appearance(dark: boolean) {
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return {
    theme: dark ? ('night' as const) : ('stripe' as const),
    variables: {
      colorPrimary: token('--color-primary'),
      // Samme creme som oversigten ved siden af (bg-base-200).
      colorBackground: token('--color-base-200'),
      colorText: token('--color-base-content'),
      fontFamily: '"DM Sans", system-ui, sans-serif',
      borderRadius: '12px',
    },
    // Fokus er én streg i tekstfarven, som appens egne felter (index.css), i
    // stedet for Stripes glød. Den åbne liste i et valgfelt tegner browseren
    // selv, så den kan ikke ændres.
    rules: {
      '.Input:focus': {
        borderColor: token('--color-base-content'),
        boxShadow: `inset 0 0 0 1px ${token('--color-base-content')}`,
        outline: 'none',
      },
    },
  };
}

function PayForm({
  id,
  due,
  waived,
  onWaive,
}: {
  id: string;
  due: string;
  waived: boolean;
  onWaive: (waived: boolean) => void;
}) {
  const { t } = useI18n();
  const result = useCheckoutElements();
  const waive = useWaiveWithdrawal(id);
  // Apple og Google tillader kun sort eller hvid på deres knapper: sort i lys,
  // hvid i mørk.
  const wallet = useDarkTheme() ? 'white' : 'black';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Apple Pay og Google Pay står øverst, når browseren har dem. Ellers er der
  // ingen knapper og ingen "eller betal med kort".
  const [express, setExpress] = useState(false);

  if (result.type === 'loading') {
    return <PaymentSkeleton due={due} waived={waived} onWaive={onWaive} />;
  }
  if (result.type === 'error') return <FormError>{t('sample.checkoutError')}</FormError>;

  async function pay() {
    if (result.type !== 'success') return;
    setBusy(true);
    setError(null);
    try {
      // Fluebenet gemmes på ordren, før kortet trækkes.
      await waive.mutateAsync();
    } catch {
      setError(t('sample.checkoutError'));
      setBusy(false);
      return;
    }
    // Går det igennem, sender Stripe videre til smagsprøven (return_url).
    const confirmed = await result.checkout.confirm();
    if (confirmed.type === 'error') setError(confirmed.error.message);
    setBusy(false);
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void pay();
      }}
    >
      <div className={express ? 'flex flex-col gap-5' : 'hidden'}>
        {/* Apple Pay og Google Pay kan først trykkes, når fluebenet er sat,
            ligesom "Betal". */}
        <div
          aria-disabled={!waived}
          className={`transition-opacity duration-200 ${waived ? '' : 'pointer-events-none opacity-40'}`}
        >
          <ExpressCheckoutElement
            options={{
              buttonHeight: 52,
              buttonTheme: { applePay: wallet, googlePay: wallet },
              buttonType: { applePay: 'buy', googlePay: 'buy' },
              layout: { maxColumns: 2, overflow: 'never' },
              paymentMethodOrder: ['applePay', 'googlePay'],
              // Klarna og Amazon Pay står allerede i felterne nedenfor.
              paymentMethods: {
                amazonPay: 'never',
                klarna: 'never',
                link: 'never',
                paypal: 'never',
              },
            }}
            onReady={({ availablePaymentMethods }) =>
              setExpress(Object.values(availablePaymentMethods ?? {}).some(Boolean))
            }
            onConfirm={(event) => {
              if (result.type !== 'success') return;
              void waive
                .mutateAsync()
                .then(() => result.checkout.confirm({ expressCheckoutConfirmEvent: event }))
                .then((confirmed) => {
                  if (confirmed.type === 'error') setError(confirmed.error.message);
                })
                .catch(() => setError(t('sample.checkoutError')));
            }}
          />
        </div>
        <p className="flex items-center gap-3 text-sm sv-muted before:h-px before:flex-1 before:bg-base-300 after:h-px after:flex-1 after:bg-base-300">
          {t('buy.orCard')}
        </p>
      </div>
      <PaymentElement options={{ layout: 'accordion' }} />
      <PayFooter due={due} waived={waived} onWaive={onWaive} ready busy={busy} error={error} />
    </form>
  );
}
