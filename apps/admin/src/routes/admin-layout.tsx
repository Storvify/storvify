import { Navigate, NavLink, Outlet } from 'react-router';
import logoHvid from '../assets/logo-hvid.png';
import logo from '../assets/logo.png';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

export function AdminLayout() {
  const session = useSession();
  const { t, locale, setLocale } = useI18n();

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="border-b border-stone-200/70 dark:border-stone-800">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4 sm:px-6">
          <span className="flex items-center gap-2">
            <img src={logo} alt="Storvify" className="h-6 dark:hidden" />
            <img src={logoHvid} alt="Storvify" className="hidden h-6 dark:block" />
            <span className="font-semibold tracking-tight text-stone-400 dark:text-stone-500">
              Admin
            </span>
          </span>
          <NavLink
            to="/"
            end
            className="text-sm text-stone-500 hover:text-stone-900 aria-[current=page]:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 dark:aria-[current=page]:text-stone-100"
          >
            {t('nav.overview')}
          </NavLink>
          <div className="ml-auto flex items-center gap-4 text-sm text-stone-500 dark:text-stone-400">
            <button
              type="button"
              onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
              className="hover:text-stone-900 dark:hover:text-stone-100"
            >
              {t('locale.switch')}
            </button>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              className="hover:text-stone-900 dark:hover:text-stone-100"
            >
              {t('logout')}
            </button>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
