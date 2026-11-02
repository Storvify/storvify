import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { AuthShell, FormError } from '../components/auth-shell';
import { ProviderButtons } from '../components/provider-buttons';
import { VerifyCode } from '../components/verify-code';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

// Opret konto med Google, Apple eller mail og adgangskode. Med mail sender
// Supabase en kode via Brevo (skabelonen "Confirm sign up"), og kodetrinnet
// vises. Sproget sendes med som user_metadata, så mailen kommer på brugerens sprog.
export function Signup() {
  const session = useSession();
  const { locale, t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  if (session === undefined) return null;
  if (session) return <Navigate to="/" replace />;

  if (email) {
    return (
      <AuthShell>
        <VerifyCode email={email} onBack={() => setEmail(null)} />
      </AuthShell>
    );
  }

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const address = String(form.get('email'));
    setError(null);
    setPending(true);
    const { error } = await supabase.auth.signUp({
      email: address,
      password: String(form.get('password')),
      options: { data: { locale } },
    });
    setPending(false);
    if (error) {
      setError(t(error.code === 'weak_password' ? 'signup.errorWeakPassword' : 'signup.errorGeneric'));
      return;
    }
    setEmail(address);
  }

  return (
    <AuthShell
      footer={
        <>
          {t('signup.haveAccount')}{' '}
          <Link to="/login" className="link font-medium text-base-content">
            {t('signup.toLogin')}
          </Link>
        </>
      }
    >
      <h1 className="sv-display text-3xl sm:text-4xl lg:text-3xl 2xl:text-4xl">{t('signup.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('signup.lead')}</p>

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
          <span className="fieldset-legend">{t('signup.password')}</span>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full"
          />
          <span className="label">{t('signup.passwordHint')}</span>
        </label>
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
    </AuthShell>
  );
}
