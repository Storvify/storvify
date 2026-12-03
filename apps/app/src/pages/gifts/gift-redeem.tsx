import { ApiError, useGiftPreview, usePublicGift, useRedeemGift } from '@storvify/api-client';
import { GiftCodeSchema, onPageHost } from '@storvify/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ENV } from 'varlock/env';
import { GiftCard } from '../../components/gifts/gift-card';
import { GiftIcon, MicIcon, BookOpenIcon, UsersIcon } from '../../components/icons';
import { FormError } from '../../components/ui/form-error';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';
import { getPendingGift, setPendingGift } from '../../lib/pending-gift';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/use-session';
import { Logo } from '../../components/ui/logo';

interface ShownGift {
  recipientName: string;
  fromName: string;
  message: string | null;
}

// Indløsning af et gavekort (designet "Gavekort - indløsning", Indløs 3 og 5;
// docs/DOMAIN.md, "Gavekort"). QR-koden, mailen og /gifts/redeem lander her.
// Uden login vises gaven fra det offentlige opslag, og koden gemmes, så en ny
// bruger kommer tilbage hertil efter konto og profil (RequireProfile). Med
// login indløses den direkte, modtagerens næste nye bog er betalt, og man
// sendes videre til opsætningen af bogen. Siden viser, hvilken konto gaven
// lægges på, og advarer, hvis gaven blev mailet til en anden adresse.
export function GiftRedeem() {
  const { t } = useI18n();
  const session = useSession();
  const parsed = GiftCodeSchema.safeParse(useParams().code);

  if (!parsed.success) return <Notice title={t('giftRedeem.invalid')} signedIn={!!session} />;
  if (session === undefined) return <LoadingScreen />;
  if (!session) return <SignedOut code={parsed.data} />;
  return <SignedIn code={parsed.data} email={session.user.email} />;
}

/**
 * Siderne for modtageren, der kan åbnes uden login: logo og evt. "Log ind".
 * Med `about` står "Hvad er Storvify?" i stedet, for gavesiden har allerede
 * "Log ind" under knappen, og modtageren har ikke selv valgt Storvify.
 */
export function Page({
  signedIn,
  about,
  children,
}: {
  signedIn: boolean;
  about?: boolean;
  children: ReactNode;
}) {
  const { locale, t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Stregen går helt ud, men logoet står på linje med indholdet. */}
      <header className="border-b border-base-300">
        <div className="mx-auto flex h-16 w-full max-w-[600px] items-center justify-between px-4 sm:px-8">
          <Link to="/" aria-label={t('giftRedeem.home')}>
            <Logo className="h-6 md:h-7" />
          </Link>
          {!signedIn && about && (
            // Ny fane, så gaven stadig er åben, når man har læst.
            <a
              href={onPageHost(locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA)}
              target="_blank"
              rel="noopener"
              className="btn btn-ghost h-11 px-3 text-base font-bold"
            >
              {t('giftRedeem.about')}
            </a>
          )}
          {!signedIn && !about && (
            <Link to="/login" className="btn btn-ghost h-11 px-3 text-base font-bold">
              {t('giftRedeem.signIn')}
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[600px] flex-1 flex-col gap-7 px-4 pt-7 pb-10 sm:px-8 sm:pt-12">
        {children}
      </main>
    </div>
  );
}

/** En gave, der ikke kan indløses (ukendt, brugt, udløbet), eller en fejl. */
function Notice({ title, lead, signedIn }: { title: string; lead?: string; signedIn: boolean }) {
  const { t } = useI18n();
  return (
    <Page signedIn={signedIn}>
      <GiftIcon className="size-10 text-primary" />
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{title}</h1>
        {lead && <p className="sv-muted text-19">{lead}</p>}
      </div>
      <Link to="/" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 self-start rounded-full px-7 text-17 font-bold">
        {t(signedIn ? 'nav.toLibrary' : 'giftRedeem.toFront')}
      </Link>
    </Page>
  );
}

function errorTitle(error: unknown, t: ReturnType<typeof useI18n>['t']): string {
  if (error instanceof ApiError && error.status === 429) return t('giftRedeem.tooMany');
  if (error instanceof ApiError && error.status === 404) return t('giftRedeem.unknown');
  return t('giftRedeem.error');
}

/** "En gave til dig": gavekortet, hvad gaven er, og knappen. */
function Landing({ code, gift, action }: { code: string; gift: ShownGift; action: ReactNode }) {
  const { t } = useI18n();
  const steps = [
    { icon: MicIcon, key: 'tell' },
    { icon: BookOpenIcon, key: 'gather' },
    { icon: UsersIcon, key: 'share' },
  ] as const;
  return (
    <>
      {/* Navnet står på kortet, så titlen er kort. */}
      <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t('giftRedeem.title')}</h1>
      <GiftCard
        recipientName={gift.recipientName}
        fromName={gift.fromName}
        code={code}
        state="active"
        size="lg"
      />
      {/* Knappen står lige under kortet, så den ses uden at scrolle. */}
      {action}
      <p className="text-19">{t('giftRedeem.lead', { from: gift.fromName })}</p>
      <ol className="flex flex-col gap-4">
        {steps.map(({ icon: Icon, key }, index) => (
          <li key={key} className="flex items-start gap-4">
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-full ${index === 0 ? 'bg-accent text-accent-content' : 'bg-base-200'}`}
            >
              <Icon className="size-5" />
            </span>
            <span className="flex flex-col">
              <span className="text-17 font-bold">{t(`giftRedeem.${key}`)}</span>
              <span className="sv-muted text-15">{t(`giftRedeem.${key}Text`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

function SignedOut({ code }: { code: string }) {
  const { locale, setLocale, t } = useI18n();
  const navigate = useNavigate();
  const preview = usePublicGift(code);
  // Koden huskes, så signup eller login kommer tilbage hertil (RequireProfile).
  useEffect(() => setPendingGift(code), [code]);
  // Modtageren møder gaven på køberens sprog, og signup fortsætter på det.
  const giftLocale = preview.data?.locale;
  useEffect(() => {
    if (giftLocale) setLocale(giftLocale);
  }, [giftLocale, setLocale]);

  if (preview.isPending) return <Page signedIn={false}>{null}</Page>;
  if (preview.isError) return <Notice title={errorTitle(preview.error, t)} signedIn={false} />;
  const gift = preview.data;
  if (gift.state === 'redeemed')
    return (
      <Notice title={t('giftRedeem.taken')} lead={t('giftRedeem.takenLead')} signedIn={false} />
    );
  if (gift.state === 'cancelled') {
    return <Notice title={t('giftRedeem.cancelled')} lead={t('giftRedeem.cancelledLead')} signedIn={false} />;
  }
  if (gift.state === 'expired') {
    return (
      <Notice
        title={t('giftRedeem.expired')}
        lead={t('giftRedeem.expiredLead', { date: formatDay(gift.expiresOn, locale) })}
        signedIn={false}
      />
    );
  }

  return (
    <Page signedIn={false} about>
      <Landing
        code={code}
        gift={gift}
        action={
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="btn btn-primary h-14 rounded-full text-17 font-bold"
            >
              {t('giftRedeem.redeem')}
            </button>
            <p className="text-center text-base">
              {t('giftRedeem.haveAccount')}{' '}
              <Link to="/login" className="link font-bold">
                {t('giftRedeem.signIn')}
              </Link>
            </p>
          </div>
        }
      />
    </Page>
  );
}

function SignedIn({ code, email }: { code: string; email: string | undefined }) {
  const { locale, t } = useI18n();
  const navigate = useNavigate();
  const preview = useGiftPreview(code);
  const redeem = useRedeemGift(code);
  // Kommer man tilbage fra login eller opret konto, har man allerede valgt
  // gaven, så den indløses med det samme, og man går direkte til bogen. Kun
  // når den ikke blev mailet til en anden adresse; så vises siden.
  const [cameBack] = useState(() => getPendingGift() === code);
  const autoRedeem = cameBack && preview.data?.redeemed === 'no' && !preview.data.sentToOtherEmail;
  const started = useRef(false);
  useEffect(() => {
    if (!autoRedeem || started.current) return;
    started.current = true;
    redeem.mutate(undefined, { onSuccess: () => navigate('/books/create') });
  }, [autoRedeem, redeem, navigate]);
  // Siden er set, så RequireProfile skal ikke sende brugeren hertil igen.
  useEffect(() => setPendingGift(null), []);

  if (preview.isPending) return <Page signedIn>{null}</Page>;
  if (preview.isError) return <Notice title={errorTitle(preview.error, t)} signedIn />;
  if (autoRedeem && !redeem.isError) return <LoadingScreen />;
  const gift = preview.data;
  const expiredLead = t('giftRedeem.expiredLead', { date: formatDay(gift.expiresOn, locale) });
  if (gift.redeemed === 'byOther') return <Notice title={t('giftRedeem.taken')} signedIn />;
  if (gift.redeemed === 'cancelled')
    return <Notice title={t('giftRedeem.cancelled')} lead={t('giftRedeem.cancelledLead')} signedIn />;
  if (gift.redeemed === 'expired')
    return <Notice title={t('giftRedeem.expired')} lead={expiredLead} signedIn />;
  if (redeem.error instanceof ApiError && redeem.error.status === 410) {
    return <Notice title={t('giftRedeem.expired')} lead={expiredLead} signedIn />;
  }
  if (gift.redeemed === 'byYou') return <Yours code={code} gift={gift} />;

  const onRedeem = () => {
    if (redeem.isPending) return;
    redeem.mutate(undefined, { onSuccess: () => navigate('/books/create') });
  };
  // Logger kun ud her i browseren. Siden viser så gaven uden login og husker
  // koden, så man kommer tilbage hertil efter login på den rigtige konto.
  const switchAccount = () => void supabase.auth.signOut({ scope: 'local' });
  // Gaven blev mailet til en anden adresse: logger ud og går direkte til login
  // (eller opret konto, hvis adressen ikke har en) med mailen udfyldt, så man
  // ikke først lander på gaven igen. Bagefter sendes man tilbage hertil.
  const switchToRecipient = async () => {
    setPendingGift(code);
    await supabase.auth.signOut({ scope: 'local' });
    navigate(gift.sentToHasAccount ? '/login' : '/signup', {
      state: { email: gift.sentTo ?? '', from: `/gift/${code}` },
    });
  };
  const spinner = redeem.isPending && <span className="loading loading-spinner loading-sm" />;

  return (
    <Page signedIn>
      <Landing
        code={code}
        gift={gift}
        action={
          <div className="flex flex-col gap-3">
            {redeem.isError && <FormError>{t('giftRedeem.redeemError')}</FormError>}
            {gift.sentToOtherEmail ? (
              // Mailet til en anden adresse: at skifte konto er det oplagte, men
              // det er ikke spærret, for modtageren kan have flere mails.
              <>
                <div role="status" className="alert alert-warning alert-soft flex flex-col items-start gap-1 text-15">
                  <span className="font-bold break-all">{t('giftRedeem.otherEmailTitle', { email: gift.sentTo ?? '' })}</span>
                  <span>{t('giftRedeem.otherEmailLead', { email: email ?? '' })}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void switchToRecipient()}
                  className="btn btn-primary h-14 rounded-full text-17 font-bold"
                >
                  {t('giftRedeem.switchAccount')}
                </button>
                <button
                  type="button"
                  aria-busy={redeem.isPending}
                  onClick={onRedeem}
                  className="btn h-auto min-h-14 rounded-full border-0 bg-base-200 text-17 font-bold break-all whitespace-normal hover:bg-base-300"
                >
                  {spinner}
                  {t('giftRedeem.redeemAnyway', { email: email ?? '' })}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  // Ikke disabled: daisyUI gør en disabled knap grå. Den bliver plum
                  // med en spinner, og et ekstra tryk gør ingenting.
                  aria-busy={redeem.isPending}
                  // Knappen lover "begynd", så man lander direkte i opsætningen af bogen.
                  onClick={onRedeem}
                  className="btn btn-primary h-14 rounded-full text-17 font-bold"
                >
                  {spinner}
                  {t('giftRedeem.redeem')}
                </button>
                {email && (
                  <p className="text-center text-base break-all">
                    <span className="sv-muted">{t('giftRedeem.account')}</span>{' '}
                    <span className="font-bold">{email}</span>
                    {' · '}
                    <button type="button" onClick={switchAccount} className="link font-bold">
                      {t('giftRedeem.switchAccount')}
                    </button>
                  </p>
                )}
              </>
            )}
          </div>
        }
      />
    </Page>
  );
}

/** "Gaven er din": når modtageren åbner linket igen efter indløsningen. */
function Yours({ code, gift }: { code: string; gift: ShownGift }) {
  const { t } = useI18n();
  return (
    <Page signedIn>
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t('giftRedeem.yours')}</h1>
        <p className="sv-muted text-19">{t('giftRedeem.yoursLead', { from: gift.fromName })}</p>
      </div>
      <GiftCard
        recipientName={gift.recipientName}
        fromName={gift.fromName}
        code={code}
        state="redeemed"
        size="lg"
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          to="/books/create"
          className="btn btn-primary h-14 flex-1 rounded-full text-17 font-bold"
        >
          {t('giftRedeem.start')}
        </Link>
        <Link to="/" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 flex-1 rounded-full text-17 font-bold">
          {t('giftRedeem.library')}
        </Link>
      </div>
    </Page>
  );
}
