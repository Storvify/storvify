import { animate, AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import logoCream from '../assets/storvify-logo-cream.svg';
import logoLys from '../assets/storvify-logo-lys.svg';
import { AiDraftStatus } from '../components/ai-draft-status';
import {
  LanguageIcon,
  LogoutIcon,
  MenuIcon,
  MoonIcon,
  PanelCloseIcon,
  PanelOpenIcon,
  SunIcon,
} from '../components/icons';
import { Menu, Sidebar } from '../components/sidebar';
import { useI18n } from '../i18n/i18n';
import { duration, ease, spring } from '../lib/motion';
import { paths } from '../lib/paths';
import { currentPage, navGroups, waitingAt } from '../lib/sections';
import { supabase } from '../lib/supabase';
import { useQueues } from '../lib/use-queues';
import { isStaff, useSession } from '../lib/use-session';
import { useTheme } from '../lib/use-theme';

export function AdminLayout() {
  const session = useSession();
  if (session === undefined) return null;
  // Login logger brugere uden rolle ud og siger hvorfor.
  if (!session || !isStaff(session)) return <Navigate to={paths.login} replace />;
  return (
    <MotionConfig reducedMotion="user">
      <Frame />
    </MotionConfig>
  );
}

const MENU_KEY = 'storvify-admin-menu';

/** Menuen husker, om den er foldet. Første gang er den åben, når der er plads til den. */
function readCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(MENU_KEY);
    if (saved) return saved === 'icons';
  } catch {
    // Uden storage afgør skærmen det hver gang.
  }
  return !window.matchMedia('(min-width: 64rem)').matches;
}

const topButton =
  'inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full px-2.5 text-[15px] text-base-content/85 transition-colors hover:bg-base-content/10 hover:text-base-content';

// Topbar, menu i venstre side fra md og samme menu i en skuffe på mobil.
// Topbaren og menuen står stille, mens siden skifter.
function Frame() {
  const { t, locale, setLocale } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { item } = currentPage(useLocation().pathname);
  const queues = useQueues();
  const reduced = useReducedMotion();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawer, setDrawer] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const glide = useRef<ReturnType<typeof animate>>(undefined);
  const waiting = navGroups.some((group) =>
    group.items.some((entry) => waitingAt(entry, queues) > 0),
  );

  // Siden lægges på sin nye plads med det samme og glider derhen fra den gamle,
  // så teksten ombrydes én gang og ikke i hver frame. Afstanden måles, så det
  // også passer, når man skifter midt i bevægelsen.
  function settle(next: boolean) {
    const node = content.current!;
    const from = node.getBoundingClientRect().left;
    glide.current?.stop();
    flushSync(() => setCollapsed(next));
    node.style.transform = '';
    const offset = from - node.getBoundingClientRect().left;
    if (offset && !reduced) {
      glide.current = animate(
        node,
        { transform: [`translateX(${offset}px)`, 'translateX(0px)'] },
        { duration: duration.slow, ease: ease.out },
      );
      // En transform må ikke blive hængende: den ville flytte de faste dialoger.
      void glide.current.then(() => (node.style.transform = ''));
    }
    try {
      localStorage.setItem(MENU_KEY, next ? 'icons' : 'full');
    } catch {
      // Valget gælder så kun indtil siden genindlæses.
    }
  }

  return (
    <div className="min-h-dvh bg-base-100 text-base-content">
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-line bg-base-200 pr-3 pl-4 text-base-content sm:pr-5">
        <button
          type="button"
          onClick={() => setDrawer((open) => !open)}
          aria-label={t('nav.toggle')}
          aria-expanded={drawer}
          className={`${topButton} relative md:hidden`}
        >
          <MenuIcon className="size-5" />
          {/* Menuen er skjult på mobil, så det, der venter, vises som en prik på knappen. */}
          {waiting && (
            <span
              aria-hidden
              className="absolute top-2 right-2 size-2.5 rounded-full bg-secondary"
            />
          )}
        </button>
        {/* Står midt over menuens ikoner. */}
        <button
          type="button"
          onClick={() => settle(!collapsed)}
          aria-label={t(collapsed ? 'nav.expand' : 'nav.collapse')}
          title={t(collapsed ? 'nav.expand' : 'nav.collapse')}
          aria-expanded={!collapsed}
          className={`${topButton} max-md:hidden`}
        >
          <span className="relative size-5">
            <PanelCloseIcon
              className={`absolute inset-0 size-5 transition-opacity duration-(--t-base) ${collapsed ? 'opacity-0' : ''}`}
            />
            <PanelOpenIcon
              className={`absolute inset-0 size-5 transition-opacity duration-(--t-base) ${collapsed ? '' : 'opacity-0'}`}
            />
          </span>
        </button>
        <Link to={paths.overview} className="flex items-center gap-2.5 rounded-md px-1">
          <img src={theme === 'dark' ? logoCream : logoLys} alt="Storvify" className="h-6" />
          <span className="text-[17px] text-base-content/80">{t('topbar.admin')}</span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <Clock />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            title={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
            className={topButton}
          >
            {theme === 'dark' ? (
              <SunIcon className="size-[18px]" />
            ) : (
              <MoonIcon className="size-[18px]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
            aria-label={t('locale.switch')}
            className={topButton}
          >
            <LanguageIcon className="size-[18px]" />
            <span className="hidden sm:inline">{t('locale.switch')}</span>
          </button>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            aria-label={t('logout')}
            className={topButton}
          >
            <LogoutIcon className="size-[18px]" />
            <span className="hidden sm:inline">{t('logout')}</span>
          </button>
        </div>
      </header>

      <Sidebar
        collapsed={collapsed}
        onSettle={settle}
        onDrag={(offset) => {
          glide.current?.stop();
          content.current!.style.transform = `translateX(${offset}px)`;
        }}
      />
      <Drawer open={drawer} onClose={() => setDrawer(false)} />

      <main
        inert={drawer}
        // Luft til menuen som padding, ikke margin, så indholdet ikke beskæres, mens det glider.
        className={`overflow-x-clip px-4 pt-24 pb-16 sm:px-8 lg:px-12 ${collapsed ? 'md:pl-26 lg:pl-30' : 'md:pl-68 lg:pl-72'}`}
      >
        <div ref={content} className="mx-auto max-w-6xl">
          {/* Kun opacity: en transform her ville flytte de faste dialoger inde på siden. */}
          <motion.div
            key={item.to}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0.1 : duration.fast, ease: ease.out }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>

      {/* Et AI-forslag, der laves videre efter, editoren er lukket. */}
      <AiDraftStatus />
    </div>
  );
}

/** Menuen på mobil. Kan skubbes ud til venstre med fingeren, og Escape lukker. */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    // Bliver vinduet bredt, tager den faste menu over.
    const wide = window.matchMedia('(min-width: 48rem)');
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onClose);
    return () => {
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onClose);
      before?.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose er ny i hver render; kun åben og lukket tæller.
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 top-16 z-30 md:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration.base, ease: ease.out }}
            className="absolute inset-0 bg-(--sv-overlay) backdrop-blur-[3px]"
            onClick={onClose}
          />
          <motion.aside
            ref={panel}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%', transition: { duration: duration.base, ease: ease.out } }}
            transition={spring.drag}
            drag="x"
            dragDirectionLock
            dragConstraints={{ left: -288, right: 0 }}
            dragElastic={{ left: 0, right: 0.04 }}
            dragMomentum={false}
            onDragEnd={(_, { offset, velocity }) =>
              (offset.x < -96 || velocity.x < -400) && onClose()
            }
            className="sv-menu absolute top-0 bottom-0 left-0 w-72 touch-pan-y border-r border-line bg-base-200 pb-[env(safe-area-inset-bottom)]"
          >
            <Menu onNavigate={onClose} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function Clock() {
  const { locale } = useI18n();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), 60_000 - (Date.now() % 60_000));
    return () => clearTimeout(timer);
  }, [now]);
  return (
    <time className="mr-2 hidden text-[15px] tabular-nums text-base-content/85 lg:block">
      {new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(now)}
    </time>
  );
}
