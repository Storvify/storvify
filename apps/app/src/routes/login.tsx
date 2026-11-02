import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { AuthShell, FormError } from '../components/auth-shell';
import { ProviderButtons } from '../components/provider-buttons';
import { VerifyCode } from '../components/verify-code';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

// Login med Google, Apple og mail/adgangskode (#11). Er mailen ikke bekræftet,
// sendes en ny kode, og kodetrinnet vises. Glemt adgangskode og anonym
// smagsprøve kommer i hver sin ændring.
export function Login() {
  const session = useSession();
  const location = useLocation();
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (session === undefined) return null;
  if (session) return <Navigate to={from} replace />;

  if (unconfirmed) {
    return (
      <AuthShell>
        <VerifyCode email={unconfirmed} onBack={() => setUnconfirmed(null)} />
      </AuthShell>
    );
  }

  async function loginWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email'));
    setError(null);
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
    setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
  }

  return (
    <AuthShell
      footer={
        <>
          {t('login.noAccount')}{' '}
          <Link to="/signup" className="link font-medium text-base-content">
            {t('login.toSignup')}
          </Link>
        </>
      }
    >
      <h1 className="sv-display text-4xl lg:text-3xl 2xl:text-4xl">{t('login.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('login.lead')}</p>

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
        <label className="fieldset">
          <span className="fieldset-legend">{t('login.email')}</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full"
            placeholder={t('login.emailPlaceholder')}
          />
        </label>
        <label className="fieldset">
          <span className="fieldset-legend">{t('login.password')}</span>
          <input name="password" type="password" autoComplete="current-password" required className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full" />
        </label>
        {error && (
          <div className="mt-2">
            <FormError>{error}</FormError>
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
