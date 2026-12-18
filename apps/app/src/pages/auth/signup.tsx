import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { AccountExistsDialog } from '../../components/auth/account-exists-dialog';
import { AuthShell } from '../../components/auth/auth-shell';
import { FormError } from '../../components/ui/form-error';
import { ProviderButtons } from '../../components/auth/provider-buttons';
import { SIGNUP_EMAIL_KEY, usePendingEmail, VerifyCode } from '../../components/auth/verify-code';
import { GiftEntry } from '../../components/gifts/gift-entry';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { getPendingGift } from '../../lib/pending-gift';
import { isExistingAccount, PASSWORD_MIN_LENGTH } from '@storvify/shared';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/use-session';

// Opret konto med Google, Apple eller mail og adgangskode. Med mail sender
// Supabase en kode via Brevo (skabelonen "Confirm sign up"), og kodetrinnet
// vises. Sproget sendes med som user_metadata, så mailen kommer på brugerens sprog.
// Den indtastede mail følger med til login og tilbage (router-state).
export function Signup() {
  const session = useSession();
  const { locale, t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Mailen har allerede en konto: dialogen tilbyder login i stedet for kodetrinnet.
  const [exists, setExists] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = usePendingEmail(SIGNUP_EMAIL_KEY);
  const location = useLocation();
  const [typedEmail, setTypedEmail] = useState((location.state as { email?: string } | null)?.email ?? '');
  // Kommer brugeren fra en gave (designet Indløs 4), vises gaven over formularen.
  // Kommer man med koden fra et gavekort (mailen eller kortet øverst), står gaven
  // øverst (GiftEntry).
  const [giftCode, setGiftCode] = useState(getPendingGift);

  if (session === undefined) return <LoadingScreen />;
  if (session) return <Navigate to="/" replace />;

  if (email) {
    return (
      <AuthShell>
        <VerifyCode email={email} type="signup" onBack={() => setEmail(null)} onVerified={() => setEmail(null)} />
      </AuthShell>
    );
  }

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const address = String(form.get('email'));
    setError(null);
    setPending(true);
    const { data, error } = await supabase.auth.signUp({
      email: address,
      password: String(form.get('password')),
      options: { data: { locale } },
    });
    setPending(false);
    if (error) {
      setError(t(error.code === 'weak_password' ? 'signup.errorWeakPassword' : 'signup.errorGeneric'));
      return;
    }
    // Kontoen findes allerede: Supabase sender ingen kode, så vis login i stedet.
    if (isExistingAccount(data.user)) {
      setExists(address);
      return;
    }
    setEmail(address);
  }

  return (
    <AuthShell
      switchLink={
        <Link to="/login" state={{ email: typedEmail }} className="inline-flex h-9 items-center rounded-full border border-base-content/20 px-4 text-15 font-bold transition-colors hover:bg-base-200">
          {t('login.title')}
        </Link>
      }
      footer={
        <>
          {t('signup.haveAccount')}{' '}
          <Link to="/login" state={{ email: typedEmail }} className="link font-medium text-base-content">
            {t('signup.toLogin')}
          </Link>
        </>
      }
    >
      <h1 className="sv-display text-3xl sm:text-4xl lg:text-3xl 2xl:text-4xl">
        {t(giftCode ? 'giftRedeem.signupTitle' : 'signup.title')}
      </h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t(giftCode ? 'giftRedeem.signupLead' : 'signup.lead')}</p>
      <GiftEntry code={giftCode} onCode={setGiftCode} />

      <div className="mt-6 sm:mt-8">
        <ProviderButtons
          redirectTo="/"
          disabled={pending}
          onStart={() => setError(null)}
          onError={() => setError(t('signup.errorGeneric'))}
        />
      </div>

      <div className="divider my-4 text-sm sv-muted sm:my-6">{t('login.or')}</div>

      <form onSubmit={signUp} className="flex flex-col gap-2">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="signup-email">{t('login.email')}</label>
          </legend>
          <input
            ref={emailRef}
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={typedEmail}
            onChange={(e) => setTypedEmail(e.target.value)}
            className="input input-lg w-full"
            placeholder={t('login.emailPlaceholder')}
          />
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="signup-password">{t('signup.password')}</label>
          </legend>
          <input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            required
            className="input input-lg w-full"
          />
          <p className="label">{t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}</p>
        </fieldset>
        {error && (
          <div className="mt-2">
            <FormError>{error}</FormError>
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-4 w-full" disabled={pending}>
          {pending && <span className="loading loading-spinner loading-sm" />}
          {pending ? t('signup.submitting') : t('signup.submit')}
        </button>
      </form>
      {exists && (
        <AccountExistsDialog
          email={exists}
          onClose={(otherEmail) => {
            setExists(null);
            if (otherEmail) emailRef.current?.focus();
          }}
        />
      )}
    </AuthShell>
  );
}
