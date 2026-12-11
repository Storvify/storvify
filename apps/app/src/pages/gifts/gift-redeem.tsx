import { hasStatus, useGiftPreview, usePublicGift, useRedeemGift } from '@storvify/api-client';
import { GiftCodeSchema } from '@storvify/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { GiftCard } from '../../components/gifts/gift-card';
import { GiftIcon, MicIcon, BookOpenIcon, UsersIcon } from '../../components/icons';
import { FormError } from '../../components/ui/form-error';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n, type Translate } from '../../i18n/i18n';
import { formatDay } from '../../lib/format-day';
import { getPendingGift, setPendingGift } from '../../lib/pending-gift';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/use-session';
import { PublicNotice, PublicPage, type PublicNoticeProps } from '../../components/ui/public-page';
import { giftRedeemPath, newBookPath } from '../../lib/paths';

interface ShownGift {
  recipientName: string;
  fromName: string;
  message: string | null;
}

// Indløsning af et gavekort (designet "Gavekort - indløsning", Indløs 3 og 5;
// docs/DOMAIN.md, "Gavekort"). QR-koden, mailen, /gifts/redeem og landingens
// indløs-modal lander her.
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

/** En gave, der ikke kan indløses (ukendt, brugt, udløbet), eller en fejl. */
function Notice(props: Omit<PublicNoticeProps, 'icon'>) {
  return <PublicNotice icon={GiftIcon} {...props} />;
}

function errorTitle(error: unknown, t: Translate): string {
  if (hasStatus(error, 429)) return t('giftRedeem.tooMany');
  if (hasStatus(error, 404)) return t('giftRedeem.unknown');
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
  // Fra landingens indløs-modal (?redeem=1) har man allerede set kortet og
  // trykket Indløs, så en gave, der kan indløses, går direkte til opret konto.
  const fromLanding = useSearchParams()[0].get('redeem') === '1';
  const skip = fromLanding && preview.data?.state === 'open';
  // Koden huskes, så signup eller login kommer tilbage hertil (RequireProfile).
  useEffect(() => {
    setPendingGift(code);
    if (skip) navigate('/signup', { replace: true });
  }, [code, skip, navigate]);
  // Modtageren møder gaven på køberens sprog, og signup fortsætter på det.
  const giftLocale = preview.data?.locale;
  useEffect(() => {
    if (giftLocale) setLocale(giftLocale);
  }, [giftLocale, setLocale]);

  if (preview.isPending || skip) return <PublicPage signedIn={false}>{null}</PublicPage>;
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
    <PublicPage signedIn={false} about>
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
    </PublicPage>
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
    redeem.mutate(undefined, { onSuccess: () => navigate(newBookPath()) });
  }, [autoRedeem, redeem, navigate]);
  // Siden er set, så RequireProfile skal ikke sende brugeren hertil igen.
  useEffect(() => setPendingGift(null), []);

  if (preview.isPending) return <PublicPage signedIn>{null}</PublicPage>;
  if (preview.isError) return <Notice title={errorTitle(preview.error, t)} signedIn />;
  if (autoRedeem && !redeem.isError) return <LoadingScreen />;
  const gift = preview.data;
  const expiredLead = t('giftRedeem.expiredLead', { date: formatDay(gift.expiresOn, locale) });
  if (gift.redeemed === 'byOther') return <Notice title={t('giftRedeem.taken')} signedIn />;
  if (gift.redeemed === 'cancelled')
    return <Notice title={t('giftRedeem.cancelled')} lead={t('giftRedeem.cancelledLead')} signedIn />;
  if (gift.redeemed === 'expired')
    return <Notice title={t('giftRedeem.expired')} lead={expiredLead} signedIn />;
  if (hasStatus(redeem.error, 410)) {
    return <Notice title={t('giftRedeem.expired')} lead={expiredLead} signedIn />;
  }
  if (gift.redeemed === 'byYou') return <Yours code={code} gift={gift} />;

  const onRedeem = () => {
    if (redeem.isPending) return;
    redeem.mutate(undefined, { onSuccess: () => navigate(newBookPath()) });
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
      state: { email: gift.sentTo ?? '', from: giftRedeemPath(code) },
    });
  };
  const spinner = redeem.isPending && <span className="loading loading-spinner loading-sm" />;

  return (
    <PublicPage signedIn>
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
                    <span className="font-bold">{email}</span>{' '}
                    <button type="button" onClick={switchAccount} className="link ml-2 font-bold">
                      {t('giftRedeem.switchAccount')}
                    </button>
                  </p>
                )}
              </>
            )}
          </div>
        }
      />
    </PublicPage>
  );
}

/** "Gaven er din": når modtageren åbner linket igen efter indløsningen. */
function Yours({ code, gift }: { code: string; gift: ShownGift }) {
  const { t } = useI18n();
  return (
    <PublicPage signedIn>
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
          to={newBookPath()}
          className="btn btn-primary h-14 flex-1 rounded-full text-17 font-bold"
        >
          {t('giftRedeem.start')}
        </Link>
        <Link to="/" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 flex-1 rounded-full text-17 font-bold">
          {t('giftRedeem.library')}
        </Link>
      </div>
    </PublicPage>
  );
}
