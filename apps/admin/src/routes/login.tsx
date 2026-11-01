import { useState } from 'react';
import { Navigate } from 'react-router';
import logoHvid from '../assets/logo-hvid.png';
import logo from '../assets/logo.png';
import { GoogleIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

// Login med Google. Alle med en Google-konto kan logge ind, indtil admin får
// en admin-rolle i Supabase, som api'en tjekker.
export function Login() {
  const session = useSession();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);

  if (session === undefined) return null;
  if (session) return <Navigate to="/" replace />;

  async function login() {
    // Supabase sender brugeren tilbage hertil; URL'en skal stå under Redirect URLs.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) setError(error.message);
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
        <button
          type="button"
          onClick={login}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-stone-900 px-6 py-3 text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white"
        >
          <GoogleIcon className="size-5 shrink-0 rounded-full bg-white p-0.5" />
          {t('login.button')}
        </button>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
    </main>
  );
}
