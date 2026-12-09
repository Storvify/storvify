import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import { DK, GB } from 'country-flag-icons/react/3x2';
import logoCream from '../assets/storvify-logo-cream.svg';
import logoLys from '../assets/storvify-logo-lys.svg';
import {
  AlertIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
} from '../components/icons';
import { alertClass } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { isStaff, useSession } from '../lib/use-session';
import { paths } from '../lib/paths';

// Login med mail og adgangskode, kun for os. Siden ligger bag Cloudflare Access
// (docs/DEPLOYMENT.md), og kun brugere med en StaffRole i app_metadata kommer
// ind; andre logges ud igen med det samme. Api'en tjekker rollen igen.
// Siden er kun for os, så den er bare logoet og formularen.
export function Login() {
  const session = useSession();
  const { t, locale, setLocale } = useI18n();
  const [error, setError] = useState<'login.error' | 'login.denied' | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (session && !isStaff(session)) {
      supabase.auth.signOut().then(() => setError('login.denied'));
    }
  }, [session]);

  if (session === undefined) return null;
  if (session && isStaff(session)) return <Navigate to={paths.overview} replace />;

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setPending(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    setPending(false);
    if (error) setError('login.error');
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-base-100 px-4 py-12 text-base-content">
      <div className="w-full max-w-md">
        <img src={logoLys} alt="Storvify" className="mb-10 h-8 w-auto dark:hidden" />
        <img src={logoCream} alt="Storvify" className="mb-10 hidden h-8 w-auto dark:block" />
        <h1 className="sv-display text-4xl">{t('login.title')}</h1>
        <p className="sv-muted mt-2 text-lg">{t('login.subtitle')}</p>

        <form onSubmit={login} className="mt-8">
          <fieldset className="fieldset gap-5" disabled={pending}>
            <div>
              <label className="mb-2 block text-[15px] font-medium" htmlFor="email">
                {t('login.email')}
              </label>
              <label className="input input-lg w-full">
                <MailIcon className="size-5 opacity-70" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  autoFocus
                  className="grow"
                />
              </label>
            </div>
            <div>
              <label className="mb-2 block text-[15px] font-medium" htmlFor="password">
                {t('login.password')}
              </label>
              <label className="input input-lg w-full pr-1">
                <LockIcon className="size-5 opacity-70" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="grow"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={t(showPassword ? 'login.hidePassword' : 'login.showPassword')}
                  aria-pressed={showPassword}
                  className="btn btn-ghost btn-circle"
                >
                  {showPassword ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
                </button>
              </label>
            </div>

            {error && (
              <div role="alert" className={alertClass}>
                <AlertIcon className="size-5 shrink-0 text-secondary" />
                <span>{t(error)}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block mt-2">
              {pending && <span className="loading loading-spinner loading-sm" />}
              {t(pending ? 'login.pending' : 'login.button')}
            </button>
          </fieldset>
        </form>

        <div className="mt-10 flex items-center justify-between gap-4">
          <p className="sv-muted flex items-center gap-2 text-[15px]">
            <ShieldIcon className="size-4" />
            {t('login.protected')}
          </p>
          {/* Flaget viser sproget, man skifter til. */}
          <button
            type="button"
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
            aria-label={t('locale.switch')}
            title={t('locale.switch')}
            className="shrink-0 opacity-80 transition-opacity hover:opacity-100"
          >
            {locale === 'da' ? <GB className="block h-3 w-[18px] rounded-[2px]" /> : <DK className="block h-3 w-[18px] rounded-[2px]" />}
          </button>
        </div>
      </div>
    </main>
  );
}
