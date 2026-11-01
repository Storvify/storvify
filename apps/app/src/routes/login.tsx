import type { Provider } from '@supabase/supabase-js';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import logo from '../assets/logo.png';
import { AppleIcon, GoogleIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

type Pending = 'google' | 'apple' | 'email' | null;

// Login med Google, Apple og mail/adgangskode (#11). Opret konto ligger i
// signup.tsx; glemt adgangskode og anonym smagsprøve kommer i hver sin ændring.
export function Login() {
  const session = useSession();
  const location = useLocation();
  const { t } = useI18n();
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (session === undefined) return null;
  if (session) return <Navigate to={from} replace />;

  async function loginWithProvider(provider: Extract<Provider, 'google' | 'apple'>) {
    setError(null);
    setPending(provider);
    // Supabase sender brugeren tilbage hertil; URL'en skal stå under Redirect URLs.
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}${from}` },
    });
    if (error) {
      setError(t('login.errorGeneric'));
      setPending(null);
    }
  }

  async function loginWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setPending('email');
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    // Ved succes sender useSession brugeren videre; knappen forbliver optaget.
    if (error) {
      setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
      setPending(null);
    }
  }

  const busy = pending !== null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <img src={logo} alt="Storvify" className="mb-10 h-8" />
      <section className="w-full max-w-md rounded-box border border-base-300 bg-base-200 p-6 sm:p-8">
        <h1 className="sv-display text-4xl">{t('login.title')}</h1>
        <p className="mt-2 text-lg sv-muted">{t('login.lead')}</p>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            className="btn btn-outline btn-primary btn-lg w-full"
            disabled={busy}
            onClick={() => loginWithProvider('google')}
          >
            {pending === 'google' ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <GoogleIcon className="size-[18px] shrink-0 -translate-y-px" />
            )}
            {pending === 'google' ? t('login.redirecting') : t('login.google')}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-primary btn-lg w-full"
            disabled={busy}
            onClick={() => loginWithProvider('apple')}
          >
            {pending === 'apple' ? (
              <span className="loading loading-spinner loading-sm" />
            ) : (
              <AppleIcon className="size-5 shrink-0 -translate-y-px" />
            )}
            {pending === 'apple' ? t('login.redirecting') : t('login.apple')}
          </button>
        </div>

        <div className="divider my-6 text-sm sv-muted">{t('login.or')}</div>

        <form onSubmit={loginWithEmail} className="flex flex-col gap-2">
          <label className="fieldset">
            <span className="fieldset-legend">{t('login.email')}</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              className="input input-lg w-full"
              placeholder={t('login.emailPlaceholder')}
            />
          </label>
          <label className="fieldset">
            <span className="fieldset-legend">{t('login.password')}</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="input input-lg w-full"
            />
          </label>
          <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={busy}>
            {pending === 'email' && <span className="loading loading-spinner loading-sm" />}
            {pending === 'email' ? t('login.submitting') : t('login.submit')}
          </button>
        </form>

        <p className="mt-6 sv-muted">
          {t('login.noAccount')}{' '}
          <Link to="/signup" className="link">
            {t('login.toSignup')}
          </Link>
        </p>

        {/* Statusfarver er ikke besluttet i designsystemet, så fejlen er almindelig tekst. */}
        {error && (
          <p role="alert" className="mt-4">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
