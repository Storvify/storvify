import { useSupportUnread } from '@storvify/api-client';
import { useState } from 'react';
import { Navigate, Outlet } from 'react-router';
import logoCream from '../assets/storvify-logo-cream.svg';
import { AiDraftStatus } from '../components/ai-draft-status';
import { LanguageIcon, LogoutIcon, MenuIcon, MoonIcon, SunIcon } from '../components/icons';
import { Sidebar } from '../components/sidebar';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { isStaff, useSession } from '../lib/use-session';
import { useTheme } from '../lib/use-theme';
import { paths } from '../lib/paths';

// Fast bordeaux topbar i begge temaer, fast menu fra md og op, og en skuffe
// med samme menu på mobil.
export function AdminLayout() {
  const session = useSession();
  const { t, locale, setLocale } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useSupportUnread({ enabled: !!session && isStaff(session) }).data;
  const hasUnread = !!unread && unread.feedback + unread.contact > 0;

  if (session === undefined) return null;
  // Login logger brugere uden rolle ud og siger hvorfor.
  if (!session || !isStaff(session)) return <Navigate to={paths.login} replace />;

  const topButton =
    'inline-flex h-10 items-center gap-2 rounded-full px-3 text-[15px] text-topbar-content/85 transition-colors hover:bg-topbar-content/10 hover:text-topbar-content';

  return (
    <div className="min-h-dvh bg-base-100 text-base-content">
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center gap-2 border-b border-base-300 bg-topbar px-3 text-topbar-content sm:px-5">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={t('nav.toggle')}
          aria-expanded={menuOpen}
          className={`${topButton} relative md:hidden`}
        >
          <MenuIcon className="size-5" />
          {/* Menuen er skjult på mobil, så ulæste vises som en prik på knappen. */}
          {hasUnread && <span aria-hidden className="absolute right-2 top-2 size-2.5 rounded-full bg-secondary" />}
        </button>
        <span className="flex items-center gap-2.5 px-1">
          <img src={logoCream} alt="Storvify" className="h-6" />
          <span className="text-[17px] text-topbar-content/80">{t('topbar.admin')}</span>
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            title={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            className={topButton}
          >
            {theme === 'dark' ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
          </button>
          <button type="button" onClick={() => setLocale(locale === 'da' ? 'en' : 'da')} className={topButton}>
            <LanguageIcon className="size-[18px]" />
            <span className="hidden sm:inline">{t('locale.switch')}</span>
          </button>
          <button type="button" onClick={() => supabase.auth.signOut()} className={topButton}>
            <LogoutIcon className="size-[18px]" />
            <span className="hidden sm:inline">{t('logout')}</span>
          </button>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-16 hidden w-60 border-r border-base-300 bg-base-200 md:block">
        <Sidebar />
      </aside>

      <div
        className={`fixed inset-0 top-16 z-40 transition-opacity duration-200 md:hidden ${
          menuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="sv-overlay absolute inset-0" onClick={() => setMenuOpen(false)} />
        <aside
          className={`absolute bottom-0 left-0 top-0 w-72 border-r border-base-300 bg-base-200 shadow-xl transition-[translate] duration-200 ease-out ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </aside>
      </div>

      <main className="px-4 pb-16 pt-24 sm:px-8 md:ml-60 lg:px-12">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      {/* Et AI-forslag, der laves videre efter, editoren er lukket. */}
      <AiDraftStatus />
    </div>
  );
}
