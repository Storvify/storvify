import type { User } from '@supabase/supabase-js';
import type { ComponentType, SVGProps } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import logo from '../assets/logo.png';
import { DisplaySync } from './display-sync';
import { BookOpenIcon, GiftIcon, PlusIcon, SettingsIcon } from '../components/icons';
import { LocaleSync } from './locale-sync';
import { ProfileMenu } from './profile-menu';
import { useI18n } from '../i18n/i18n';
import { orderOrigin } from '../lib/order-origin';
import { useSession } from '../lib/use-session';
import { useDisplayName } from '../lib/user';

type NavLabel = 'nav.library' | 'nav.gifts' | 'nav.help' | 'account.settings';

// Topmenuen fra md og op; daisyUI-menuen med ikoner nederst på mobil.
// Kontakt og feedback er undersider til Hjælp, men ligger ikke under /help.
const topNav: { to: string; label: NavLabel; also?: string[] }[] = [
  { to: '/', label: 'nav.library' },
  { to: '/gifts', label: 'nav.gifts' },
  { to: '/help', label: 'nav.help', also: ['/contact', '/feedback'] },
];
const bottomNav: { to: string; label: NavLabel; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: '/', label: 'nav.library', icon: BookOpenIcon },
  { to: '/gifts', label: 'nav.gifts', icon: GiftIcon },
  { to: '/settings', label: 'account.settings', icon: SettingsIcon },
];

export function AppLayout() {
  const { t } = useI18n();
  const session = useSession();
  const location = useLocation();
  // Et gavekort åbnet fra Ordrer og gaver hører ikke under Gaver.
  const notGifts = orderOrigin(location.state) !== undefined;

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="flex min-h-dvh flex-col bg-base-100 text-base-content">
      <LocaleSync userId={session.user.id} />
      <DisplaySync userId={session.user.id} />
      {/* Headeren bliver stående øverst, når man scroller, på alle skærme. */}
      <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-10 px-4 md:h-[84px] md:px-6 lg:px-12 xl:px-24">
          <Link to="/" className="shrink-0">
            <img src={logo} alt="Storvify" className="h-6 md:h-7" />
          </Link>
          <nav aria-label={t('nav.label')} className="hidden gap-2 md:flex">
            {topNav.map(({ to, label, also }) => {
              const className = `rounded-selector px-[18px] py-2 font-medium aria-[current=page]:bg-base-200 aria-[current=page]:font-bold ${also?.includes(location.pathname) ? 'bg-base-200 font-bold' : ''}`;
              return to === '/gifts' && notGifts ? (
                <Link key={to} to={to} className={className}>
                  {t(label)}
                </Link>
              ) : (
                <NavLink key={to} to={to} className={className}>
                  {t(label)}
                </NavLink>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/books/create" className="btn btn-primary hidden h-auto min-h-12 px-[22px] text-base md:inline-flex">
              <PlusIcon className="size-5" />
              {t('newBook')}
            </Link>
            <AccountMenu user={session.user} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-28 pt-6 md:px-6 md:pb-16 md:pt-10 lg:px-12 xl:px-24">
        <Outlet context={session} />
      </main>

      <nav aria-label={t('nav.label')} className="fixed inset-x-0 bottom-4 flex justify-center md:hidden">
        <ul className="menu menu-horizontal rounded-box bg-base-200 shadow-sm">
          {bottomNav.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                aria-label={t(label)}
                data-tip={t(label)}
                className={({ isActive }) => `tooltip ${isActive && !(to === '/gifts' && notGifts) ? 'menu-active' : ''}`}
              >
                <Icon className="size-6" />
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function AccountMenu({ user }: { user: User }) {
  return <ProfileMenu name={useDisplayName(user)} email={user.email ?? null} />;
}
