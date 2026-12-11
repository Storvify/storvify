import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthShell } from '../../components/auth/auth-shell';
import { GiftEntry } from '../../components/gifts/gift-entry';
import { FormError } from '../../components/ui/form-error';
import { ProviderButtons } from '../../components/auth/provider-buttons';
import { ForgotPassword, NewPassword } from '../../components/auth/reset-password';
import { SIGNUP_EMAIL_KEY, usePendingEmail, VerifyCode } from '../../components/auth/verify-code';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { getPendingGift } from '../../lib/pending-gift';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/use-session';

const RESET_EMAIL_KEY = 'storvify.resetEmail';

// Login med Google, Apple og mail/adgangskode (#11). Er mailen ikke bekræftet,
// sendes en ny kode, og kodetrinnet vises. Den indtastede mail følger med til
// opret konto (router-state, aldrig URL'en), og passer mail og adgangskode
// ikke, foreslår fejlen også at oprette en konto, da Supabase ikke siger, om
// mailen findes. Glemt adgangskode skifter visning
// på samme side: mail, kode, ny adgangskode. Anonym smagsprøve kommer i sin
// egen ændring. Øverst kan man indløse et gavekort (GiftEntry, som på opret
// konto); efter login sender RequireProfile en til gaven, som så indløses.
export function Login() {
  const session = useSession();
  const location = useLocation();
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = usePendingEmail(SIGNUP_EMAIL_KEY);
  const [forgot, setForgot] = useState(false);
  const [resetEmail, setResetEmail] = usePendingEmail(RESET_EMAIL_KEY);
  const state = location.state as { from?: string; email?: string } | null;
  const from = state?.from ?? '/';
  const [typedEmail, setTypedEmail] = useState(state?.email ?? '');
  const [noMatch, setNoMatch] = useState(false);
  // Gaven, der venter (fra mailen via gavens side eller kortet øverst).
  const [giftCode, setGiftCode] = useState(getPendingGift);

  if (session === undefined) return <LoadingScreen />;

  // Koden til nulstilling giver en session, men brugeren skal først vælge en
  // ny adgangskode; derfor kommer dette trin før omdirigeringen.
  if (resetEmail) {
    return (
      <AuthShell>
        {session ? (
          <NewPassword onDone={() => setResetEmail(null)} />
        ) : (
          <VerifyCode
            email={resetEmail}
            type="recovery"
            onBack={() => {
              setResetEmail(null);
              setForgot(true);
            }}
          />
        )}
      </AuthShell>
    );
  }

  if (session) return <Navigate to={from} replace />;

  if (unconfirmed) {
    return (
      <AuthShell>
        <VerifyCode email={unconfirmed} type="signup" onBack={() => setUnconfirmed(null)} onVerified={() => setUnconfirmed(null)} />
      </AuthShell>
    );
  }

  if (forgot) {
    return (
      <AuthShell>
        <ForgotPassword
          onBack={() => setForgot(false)}
          onSent={(email) => {
            setForgot(false);
            setResetEmail(email);
          }}
        />
      </AuthShell>
    );
  }

  async function loginWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email'));
    setError(null);
    setNoMatch(false);
    setPending(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: String(form.get('password')),
    });
    // Ved succes sender useSession brugeren videre; knappen forbliver optaget.
    if (!error) return;
    setPending(false);
    if (error.code === 'email_not_confirmed') {
      // Den første kode kan være udløbet, så der sendes altid en ny.
      await supabase.auth.resend({ type: 'signup', email });
      setUnconfirmed(email);
      return;
    }
    setNoMatch(error.code === 'invalid_credentials');
    setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
  }

  return (
    <AuthShell
      switchLink={
        <Link to="/signup" state={{ email: typedEmail }} className="inline-flex h-9 items-center rounded-full border border-base-content/20 px-4 text-15 font-bold transition-colors hover:bg-base-200">
          {t('signup.title')}
        </Link>
      }
      footer={
        <>
          {t('login.noAccount')}{' '}
          <Link to="/signup" state={{ email: typedEmail }} className="link font-medium text-base-content">
            {t('login.toSignup')}
          </Link>
        </>
      }
    >
      <h1 className="sv-display text-3xl sm:text-4xl lg:text-3xl 2xl:text-4xl">{t('login.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t(giftCode ? 'giftRedeem.loginLead' : 'login.lead')}</p>
      <GiftEntry code={giftCode} onCode={setGiftCode} />

      <div className="mt-6 sm:mt-8">
        <ProviderButtons
          redirectTo={from}
          disabled={pending}
          onStart={() => setError(null)}
          onError={() => setError(t('login.errorGeneric'))}
        />
      </div>

      <div className="divider my-4 text-sm sv-muted sm:my-6">{t('login.or')}</div>

      <form onSubmit={loginWithEmail} className="flex flex-col gap-2">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="login-email">{t('login.email')}</label>
          </legend>
          <input
            id="login-email"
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
            <label htmlFor="login-password">{t('login.password')}</label>
          </legend>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input input-lg w-full"
          />
          <button type="button" className="link link-hover label justify-self-end" disabled={pending} onClick={() => setForgot(true)}>
            {t('login.forgot')}
          </button>
        </fieldset>
        {error && (
          <div className="mt-2">
            <FormError>
              {error}
              {noMatch && (
                <>
                  {' '}
                  {t('login.newHere')}{' '}
                  <Link to="/signup" state={{ email: typedEmail }} className="link font-medium">
                    {t('login.signupWithEmail')}
                  </Link>
                </>
              )}
            </FormError>
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-4 w-full" disabled={pending}>
          {pending && <span className="loading loading-spinner loading-sm" />}
          {pending ? t('login.submitting') : t('login.submit')}
        </button>
      </form>
    </AuthShell>
  );
}
