import { visibleEmail } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useEffect, useState, type ComponentType, type SVGProps } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { AnalyticsSync } from './analytics-sync';
import { DisplaySync } from './display-sync';
import { BooksIcon, GiftIcon, PlusIcon, SettingsIcon } from '../components/icons';
import { LocaleSync } from './locale-sync';
import { ProfileMenu } from './profile-menu';
import { useI18n } from '../i18n/i18n';
import { orderOrigin } from '../lib/order-origin';
import { useSession } from '../lib/use-session';
import { useAvatarUrl, useDisplayName } from '../lib/user';
import { Logo } from '../components/ui/logo';
import { useImmersive } from '../lib/immersive';
import { ActivePlayer, DockPlayer, PlayerSpacer } from '../components/player/active-player';
import { PlayerProvider } from '../components/player/player-context';
import { newBookPath } from '../lib/paths';

type NavLabel = 'nav.library' | 'nav.gifts' | 'nav.help' | 'account.settings';

// Topmenuen fra md og op; daisyUI-menuen med ikoner nederst på mobil.
// Kontakt og feedback er undersider til Hjælp, men ligger ikke under /help.
const topNav: { to: string; label: NavLabel; also?: string[] }[] = [
  { to: '/', label: 'nav.library' },
  { to: '/gifts', label: 'nav.gifts' },
  { to: '/help', label: 'nav.help', also: ['/contact', '/feedback'] },
];
const bottomNav: { to: string; label: NavLabel; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { to: '/', label: 'nav.library', icon: BooksIcon },
  { to: '/gifts', label: 'nav.gifts', icon: GiftIcon },
  { to: '/settings', label: 'account.settings', icon: SettingsIcon },
];

export function AppLayout() {
  const { t } = useI18n();
  const session = useSession();
  const location = useLocation();
  // Et gavekort åbnet fra Ordrer og gaver hører ikke under Gaver.
  const notGifts = orderOrigin(location.state) !== undefined;
  const immersive = useImmersive();
  // Tooltippen i bundmenuen vises kort efter et tryk og lukker selv. Med :hover
  // ville den blive hængende på touch, til man trykker et andet sted.
  const [tip, setTip] = useState<string | null>(null);
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(null), 1500);
    return () => clearTimeout(timer);
  }, [tip]);

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  // Afspilleren ligger i layoutet, så lyden fortsætter, når man skifter side.
  return (
    <PlayerProvider>
      <div className="flex min-h-dvh flex-col bg-base-100 text-base-content">
        <LocaleSync userId={session.user.id} />
        <DisplaySync userId={session.user.id} />
        <AnalyticsSync userId={session.user.id} />
        {/* Headeren bliver stående øverst, når man scroller, på alle skærme. Bogsiden
            med afspilleren har ingen menu, kun en fast bjælke med vejen tilbage. */}
        {immersive && (
          <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100 pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex h-16 max-w-[1440px] items-center px-4 md:h-[84px] md:short:h-16 md:px-6 lg:px-12 xl:px-24">
              <Link
                to="/"
                className="btn border-0 bg-base-200 hover:bg-base-300 -ml-1 gap-1.5 rounded-full pr-4 pl-3 text-[15px] font-medium whitespace-nowrap"
              >
                <BooksIcon className="size-5" />
                {t('nav.toLibrary')}
              </Link>
            </div>
          </header>
        )}
        {!immersive && (
          <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100 pt-[env(safe-area-inset-top)]">
            <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-10 px-4 md:h-[84px] md:short:h-16 md:px-6 lg:px-12 xl:px-24">
              <Link to="/" className="shrink-0">
                <Logo className="h-7" />
              </Link>
              <nav aria-label={t('nav.label')} className="hidden gap-2 md:flex">
                {topNav.map(({ to, label, also }) => {
                  const className = `rounded-selector px-[18px] py-2 font-medium transition-colors hover:bg-base-200 aria-[current=page]:bg-base-200 aria-[current=page]:font-bold ${also?.includes(location.pathname) ? 'bg-base-200 font-bold' : ''}`;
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
                <Link to={newBookPath()} data-tour="new-book" className="btn btn-primary hidden h-auto min-h-12 px-[22px] text-base md:inline-flex">
                  <PlusIcon className="size-5" />
                  {t('newBook')}
                </Link>
                {/* På mobil har bundmenuen ingen "Ny bog", så knappen står her som "Opret". */}
                <Link
                  to={newBookPath()}
                  aria-label={t('newBook')}
                  className="btn btn-primary btn-md gap-1.5 rounded-full px-4 md:hidden"
                >
                  <PlusIcon className="size-5" />
                  {t('newBookShort')}
                </Link>
                <AccountMenu user={session.user} />
              </div>
            </div>
          </header>
        )}

        <main
          className={`mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 md:px-6 md:pb-16 lg:px-12 xl:px-24 ${
            immersive ? 'pb-6 pt-6 md:pt-10 md:short:pt-6' : 'pb-28 pt-6 md:pt-10 md:short:pt-6'
          }`}
        >
          <Outlet context={session} />
          <PlayerSpacer />
        </main>

        {!immersive && (
          <nav aria-label={t('nav.label')} className="fixed inset-x-0 bottom-4 flex justify-center md:hidden">
            <ul className="menu menu-horizontal rounded-box bg-base-200 shadow-sm">
              {bottomNav.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    aria-label={t(label)}
                    data-tip={t(label)}
                    onClick={() => setTip(to)}
                    className={({ isActive }) => `${tip === to ? 'tooltip tooltip-open' : ''} ${isActive && !(to === '/gifts' && notGifts) ? 'menu-active' : ''}`}
                  >
                    <Icon className="size-6" />
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {/* Afspilleren er sin egen knap til højre for bundmenuen, så menuen ikke flytter sig. */}
        {!immersive && <DockPlayer />}
        <ActivePlayer />
      </div>
    </PlayerProvider>
  );
}

function AccountMenu({ user }: { user: User }) {
  return <ProfileMenu userId={user.id} name={useDisplayName(user)} email={visibleEmail(user.email)} avatarUrl={useAvatarUrl(user)} />;
}
