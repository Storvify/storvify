import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import logoHvid from '../assets/logo-hvid.png';
import logo from '../assets/logo.png';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { isStaff, useSession } from '../lib/use-session';

const field =
  'mt-1.5 w-full rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:bg-stone-950 dark:ring-stone-700 dark:focus:ring-stone-100';

// Login med mail og adgangskode, kun for os. Kun brugere med en StaffRole i
// app_metadata kommer ind; andre logges ud igen med det samme. Api'en tjekker
// rollen igen (StaffGuard), så dette er ikke det eneste lag.
export function Login() {
  const session = useSession();
  const { t } = useI18n();
  const [error, setError] = useState<'login.error' | 'login.denied' | null>(null);
  const [pending, setPending] = useState(false);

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
    <main className="flex min-h-dvh items-center justify-center bg-stone-50 px-4 dark:bg-stone-950">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 ring-1 ring-stone-900/5 dark:bg-stone-900 dark:ring-white/10">
        <img src={logo} alt="" className="mb-6 h-8 dark:hidden" />
        <img src={logoHvid} alt="" className="mb-6 hidden h-8 dark:block" />
        <p className="text-sm text-stone-500 dark:text-stone-400">{t('brand')}</p>
        <h1 className="mt-1 text-2xl font-semibold text-stone-900 dark:text-stone-50">
          {t('login.title')}
        </h1>
        <form onSubmit={login} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="text-sm font-medium">
              {t('login.email')}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              className={field}
            />
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium">
              {t('login.password')}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={field}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {t(error)}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-full bg-stone-900 px-6 py-3 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
          >
            {t('login.button')}
          </button>
        </form>
      </div>
    </main>
  );
}
