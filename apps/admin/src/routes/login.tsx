import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import logoHvid from '../assets/logo-hvid.png';
import logo from '../assets/logo.png';
import {
  AlertIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
} from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { isStaff, useSession } from '../lib/use-session';

// Login med mail og adgangskode, kun for os. Siden ligger bag Cloudflare Access
// (docs/DEPLOYMENT.md), og kun brugere med en StaffRole i app_metadata kommer
// ind; andre logges ud igen med det samme. Api'en tjekker rollen igen.
// På store skærme står et roligt panel med linjer som i en notesbog ved siden
// af formularen; på mobil er det kun formularen.
export function Login() {
  const session = useSession();
  const { t } = useI18n();
  const [error, setError] = useState<'login.error' | 'login.denied' | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (session && !isStaff(session)) {
      supabase.auth.signOut().then(() => setError('login.denied'));
    }
  }, [session]);

  if (session === undefined) return null;
  if (session && isStaff(session)) return <Navigate to="/" replace />;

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
    <main className="grid min-h-dvh bg-base-100 text-base-content lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-base-300 bg-base-200 p-12 lg:flex">
        {/* Linjerne som i en notesbog: bøgerne begynder som noter. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,color-mix(in_oklab,var(--color-base-content)_7%,transparent)_31px,color-mix(in_oklab,var(--color-base-content)_7%,transparent)_32px)]"
        />
        <div className="relative">
          <img src={logo} alt="Storvify" className="h-8 w-auto object-contain dark:hidden" />
          <img
            src={logoHvid}
            alt="Storvify"
            className="hidden h-8 w-auto object-contain dark:block"
          />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            {t('login.heading')}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-base-content/70">{t('login.lead')}</p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-base-content/60">
          <ShieldIcon className="size-4" />
          {t('login.protected')}
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <img
            src={logo}
            alt="Storvify"
            className="mb-10 h-7 w-auto object-contain lg:hidden dark:hidden"
          />
          <img
            src={logoHvid}
            alt="Storvify"
            className="mb-10 hidden h-7 w-auto object-contain dark:block lg:dark:hidden"
          />
          <h1 className="text-3xl font-semibold tracking-tight">{t('login.title')}</h1>
          <p className="mt-2 text-base-content/70">{t('login.subtitle')}</p>

          <form onSubmit={login} className="mt-8">
            <fieldset className="fieldset gap-4" disabled={pending}>
              <div>
                <label className="label mb-1.5 text-sm text-base-content" htmlFor="email">
                  {t('login.email')}
                </label>
                <label className="input input-lg w-full">
                  <MailIcon className="size-5 opacity-50" />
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
                <label className="label mb-1.5 text-sm text-base-content" htmlFor="password">
                  {t('login.password')}
                </label>
                <label className="input input-lg w-full pr-1">
                  <LockIcon className="size-5 opacity-50" />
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
                    className="btn btn-ghost btn-sm btn-circle"
                  >
                    {showPassword ? (
                      <EyeOffIcon className="size-5" />
                    ) : (
                      <EyeIcon className="size-5" />
                    )}
                  </button>
                </label>
              </div>

              {error && (
                <div role="alert" className="alert alert-error alert-soft">
                  <AlertIcon className="size-5 shrink-0" />
                  <span>{t(error)}</span>
                </div>
              )}

              <button type="submit" className="btn btn-neutral btn-lg btn-block mt-2">
                {pending && <span className="loading loading-spinner loading-sm" />}
                {t(pending ? 'login.pending' : 'login.button')}
              </button>
            </fieldset>
          </form>

          <p className="mt-10 flex items-center gap-2 text-sm text-base-content/60 lg:hidden">
            <ShieldIcon className="size-4" />
            {t('login.protected')}
          </p>
        </div>
      </section>
    </main>
  );
}
