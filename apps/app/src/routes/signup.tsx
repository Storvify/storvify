import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import logo from '../assets/logo.png';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

type Pending = 'signup' | 'verify' | 'resend' | null;

// Opret konto med mail og adgangskode. Supabase sender en kode via Brevo
// (skabelonen "Confirm sign up"), og brugeren taster den her. Sproget sendes
// med som user_metadata, så skabelonen kan vælge dansk eller engelsk.
export function Signup() {
  const session = useSession();
  const { locale, t } = useI18n();
  const [email, setEmail] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (session === undefined) return null;
  if (session) return <Navigate to="/" replace />;

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const address = String(form.get('email'));
    setError(null);
    setPending('signup');
    const { error } = await supabase.auth.signUp({
      email: address,
      password: String(form.get('password')),
      options: { data: { locale } },
    });
    setPending(null);
    if (error) {
      setError(t(error.code === 'weak_password' ? 'signup.errorWeakPassword' : 'signup.errorGeneric'));
      return;
    }
    setEmail(address);
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) return;
    const form = new FormData(event.currentTarget);
    setError(null);
    setNotice(null);
    setPending('verify');
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: String(form.get('code')).trim(),
      type: 'signup',
    });
    // Ved succes sender useSession brugeren videre; knappen forbliver optaget.
    if (error) {
      setError(t(error.code === 'otp_expired' ? 'signup.errorCode' : 'signup.errorGeneric'));
      setPending(null);
    }
  }

  async function resend() {
    if (!email) return;
    setError(null);
    setNotice(null);
    setPending('resend');
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    setPending(null);
    if (error) setError(t('signup.errorGeneric'));
    else setNotice(t('signup.resent'));
  }

  const busy = pending !== null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <img src={logo} alt="Storvify" className="mb-10 h-8" />
      <section className="w-full max-w-md rounded-box border border-base-300 bg-base-200 p-6 sm:p-8">
        {email === null ? (
          <>
            <h1 className="sv-display text-4xl">{t('signup.title')}</h1>
            <p className="mt-2 text-lg sv-muted">{t('signup.lead')}</p>

            <form onSubmit={signUp} className="mt-8 flex flex-col gap-2">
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
                <span className="fieldset-legend">{t('signup.password')}</span>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  className="input input-lg w-full"
                />
                <span className="label">{t('signup.passwordHint')}</span>
              </label>
              <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={busy}>
                {pending === 'signup' && <span className="loading loading-spinner loading-sm" />}
                {pending === 'signup' ? t('signup.submitting') : t('signup.submit')}
              </button>
            </form>

            <p className="mt-6 sv-muted">
              {t('signup.haveAccount')}{' '}
              <Link to="/login" className="link">
                {t('signup.toLogin')}
              </Link>
            </p>
          </>
        ) : (
          <>
            <h1 className="sv-display text-4xl">{t('signup.codeTitle')}</h1>
            <p className="mt-2 text-lg sv-muted">{t('signup.codeLead', { email })}</p>

            <form onSubmit={verify} className="mt-8 flex flex-col gap-2">
              <label className="fieldset">
                <span className="fieldset-legend">{t('signup.code')}</span>
                <input
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,10}"
                  required
                  autoFocus
                  className="input input-lg w-full tracking-[0.3em]"
                />
              </label>
              <button type="submit" className="btn btn-primary btn-lg mt-4 w-full" disabled={busy}>
                {pending === 'verify' && <span className="loading loading-spinner loading-sm" />}
                {pending === 'verify' ? t('signup.verifying') : t('signup.verify')}
              </button>
            </form>

            <button type="button" className="btn btn-ghost mt-4 w-full" disabled={busy} onClick={resend}>
              {pending === 'resend' && <span className="loading loading-spinner loading-sm" />}
              {t('signup.resend')}
            </button>
            {notice && <p className="mt-4">{notice}</p>}
          </>
        )}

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
