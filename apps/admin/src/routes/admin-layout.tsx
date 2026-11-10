import { useSupportUnread } from '@storvify/api-client';
import { useState } from 'react';
import { Navigate, Outlet } from 'react-router';
import logoHvid from '../assets/logo-hvid.png';
import logo from '../assets/logo.png';
import { LanguageIcon, LogoutIcon, MenuIcon, MoonIcon, SunIcon } from '../components/icons';
import { Sidebar } from '../components/sidebar';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { isStaff, useSession } from '../lib/use-session';
import { useTheme } from '../lib/use-theme';

// Fast topbar, fast sidebar fra md og op, og en skuffe med samme menu på mobil.
export function AdminLayout() {
  const session = useSession();
  const { t, locale, setLocale } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useSupportUnread({ enabled: !!session && isStaff(session) }).data;
  const hasUnread = !!unread && unread.feedback + unread.contact > 0;

  if (session === undefined) return null;
  // Login logger brugere uden rolle ud og siger hvorfor.
  if (!session || !isStaff(session)) return <Navigate to="/login" replace />;

  const iconButton =
    'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/60 dark:hover:text-stone-100';

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center gap-2 border-b border-stone-200/70 bg-stone-50/85 px-3 backdrop-blur sm:px-4 dark:border-stone-800 dark:bg-stone-950/85">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={t('nav.toggle')}
          aria-expanded={menuOpen}
          className={`${iconButton} relative md:hidden`}
        >
          <MenuIcon className="size-5" />
          {/* Menuen er skjult på mobil, så ulæste vises som en prik på knappen. */}
          {hasUnread && <span aria-hidden className="absolute right-2 top-1.5 size-2 rounded-full bg-blue-500" />}
        </button>
        <span className="flex items-center gap-2 px-1">
          <img src={logo} alt="Storvify" className="h-6 dark:hidden" />
          <img src={logoHvid} alt="Storvify" className="hidden h-6 dark:block" />
          <span className="text-lg font-semibold tracking-tight text-stone-400 dark:text-stone-500">
            Admin
          </span>
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            title={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            className={iconButton}
          >
            {theme === 'dark' ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
            className={iconButton}
          >
            <LanguageIcon className="size-4" />
            <span className="hidden sm:inline">{t('locale.switch')}</span>
          </button>
          <button type="button" onClick={() => supabase.auth.signOut()} className={iconButton}>
            <LogoutIcon className="size-4" />
            <span className="hidden sm:inline">{t('logout')}</span>
          </button>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-16 hidden w-56 border-r border-stone-200/70 md:block dark:border-stone-800">
        <Sidebar />
      </aside>

      <div
        className={`fixed inset-0 top-16 z-40 transition-opacity duration-200 md:hidden ${
          menuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className="absolute inset-0 bg-stone-950/20 dark:bg-black/50"
          onClick={() => setMenuOpen(false)}
        />
        <aside
          className={`absolute bottom-0 left-0 top-0 w-64 border-r border-stone-200/70 bg-stone-50 shadow-xl transition-transform duration-200 ease-out dark:border-stone-800 dark:bg-stone-950 ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </aside>
      </div>

      <main className="px-4 pb-10 pt-24 sm:px-6 md:ml-56">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
