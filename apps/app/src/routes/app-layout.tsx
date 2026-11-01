import type { ComponentType, SVGProps } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import logo from '../assets/logo.png';
import { BookOpenIcon, GiftIcon, PlusIcon, UserIcon } from '../components/icons';
import { t } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';
import { displayName, initials } from '../lib/user';

type NavLabel = 'nav.library' | 'nav.gifts' | 'nav.help' | 'nav.profile';

// Topmenuen fra md og op; bundmenuen med ikoner på mobil.
const topNav: { to: string; label: NavLabel }[] = [
  { to: '/library', label: 'nav.library' },
  { to: '/gifts', label: 'nav.gifts' },
  { to: '/help', label: 'nav.help' },
];
const bottomNav: { to: string; label: NavLabel; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: '/library', label: 'nav.library', icon: BookOpenIcon },
  { to: '/gifts', label: 'nav.gifts', icon: GiftIcon },
  { to: '/profile', label: 'nav.profile', icon: UserIcon },
];

export function AppLayout() {
  const session = useSession();
  const location = useLocation();

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const name = displayName(session.user);

  return (
    <div className="flex min-h-dvh flex-col bg-base-100 text-base-content">
      <header className="border-b border-base-300">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-10 px-4 md:h-[84px] md:px-6 lg:px-12 xl:px-24">
          <Link to="/library" className="shrink-0">
            <img src={logo} alt="Storvify" className="h-6 md:h-7" />
          </Link>
          <nav aria-label={t('nav.label')} className="hidden gap-2 md:flex">
            {topNav.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className="rounded-selector px-[18px] py-2 font-medium aria-[current=page]:bg-base-200 aria-[current=page]:font-bold"
              >
                {t(label)}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/books/create" className="btn btn-primary hidden h-12 px-[22px] text-base md:inline-flex">
              <PlusIcon className="size-5" />
              {t('newBook')}
            </Link>
            <div className="dropdown dropdown-end">
              <button
                type="button"
                aria-label={t('account.menu')}
                className="btn btn-circle btn-secondary size-11 border-0 text-[15px] md:size-12 md:text-base"
              >
                {name ? initials(name) : <UserIcon className="size-5" />}
              </button>
              <ul tabIndex={0} className="menu dropdown-content z-10 mt-2 w-48 rounded-box border border-base-300 bg-base-100 p-2">
                <li>
                  <button type="button" onClick={() => supabase.auth.signOut()}>
                    {t('logout')}
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pb-28 pt-7 md:px-6 md:pb-16 md:pt-16 lg:px-12 xl:px-24">
        <Outlet context={session} />
      </main>

      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 grid h-20 grid-cols-3 border-t border-base-300 bg-base-100 px-4 pb-4 pt-2 md:hidden"
      >
        {bottomNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className="flex flex-col text-base-content/72 items-center justify-center gap-0.5 text-[13px] font-medium aria-[current=page]:font-bold aria-[current=page]:text-base-content"
          >
            <Icon className="size-6" />
            {t(label)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
