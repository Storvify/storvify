import { AnimatePresence, motion } from 'motion/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { duration, ease, spring } from '../lib/motion';
import { currentPage, navGroups, waitingAt, type NavItem } from '../lib/sections';
import { useQueues } from '../lib/use-queues';
import { CountBadge } from './count-badge';
import { Spaced } from './spaced';

type Tip = { label: string; count: number; top: number };

// Ventetiden, før navnet på et ikon vises første gang. Er ét fremme, skifter
// det med det samme til det næste.
const TIP_DELAY = 250;

/**
 * Menuen. Rækkerne er altid 13,5rem brede og bliver beskåret, når menuen foldes
 * (index.css, .sv-menu), så intet flyder om, og ikonerne står stille.
 */
export function Menu({
  collapsed = false,
  onNavigate,
  onTip,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  onTip?: (tip: Tip | null) => void;
}) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { item: current } = currentPage(pathname);
  const queues = useQueues();
  const list = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);

  // Pillen bag det valgte punkt er ét element, der glider mellem rækkerne.
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const measure = () => {
      const row = node.querySelector<HTMLElement>('[aria-current]');
      if (row) setTop(row.offsetTop);
    };
    measure();
    // Den nederste gruppe flytter sig med vinduets højde.
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [current]);

  function row(item: NavItem) {
    const count = waitingAt(item, queues);
    const Icon = item.icon;
    const show = (target: HTMLElement) => {
      if (!collapsed) return;
      const box = target.getBoundingClientRect();
      onTip?.({ label: t(item.label), count, top: box.top + box.height / 2 });
    };
    return (
      <li key={item.to}>
        <Link
          to={item.to}
          aria-current={item === current ? (pathname === item.to ? 'page' : 'true') : undefined}
          onClick={() => {
            onTip?.(null);
            onNavigate?.();
          }}
          onPointerEnter={(event) => event.pointerType === 'mouse' && show(event.currentTarget)}
          onPointerLeave={() => onTip?.(null)}
          onFocus={(event) =>
            event.currentTarget.matches(':focus-visible') && show(event.currentTarget)
          }
          onBlur={() => onTip?.(null)}
          className="sv-menu-row group relative flex h-11 items-center gap-3 pl-[15px] text-[15px] text-(--muted) transition-colors hover:bg-base-300/60 hover:text-base-content aria-[current]:font-bold aria-[current]:text-base-content aria-[current]:hover:bg-transparent"
        >
          <Icon className="size-[18px] shrink-0 transition-[scale] duration-(--t-base) ease-(--ease-out) group-active:scale-90 group-active:duration-(--t-press)" />
          <span className="sv-menu-text truncate pr-12">{t(item.label)}</span>
          <CountBadge
            count={count}
            kind={item.queue === 'contact' || item.queue === 'feedback' ? 'unread' : 'waiting'}
            className="sv-menu-count absolute top-1/2 right-3"
          />
        </Link>
      </li>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <nav
        aria-label={t('nav.label')}
        onScroll={() => onTip?.(null)}
        className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain p-3 [scrollbar-width:none]"
      >
        <div ref={list} className="relative flex min-h-full flex-col gap-5">
          {top !== null && (
            <motion.span
              aria-hidden
              initial={false}
              animate={{ y: top }}
              transition={spring.snappy}
              className="absolute inset-x-0 top-0 h-11"
            >
              <span className="sv-menu-row block h-full bg-base-300" />
            </motion.span>
          )}
          {navGroups.map(({ label, items, bottom }) => (
            <div key={label ?? 'top'} className={bottom ? 'mt-auto' : undefined}>
              {label && (
                <p className="relative pb-1.5 text-[12px] font-bold uppercase tracking-wider">
                  <span className="sv-menu-text sv-muted block px-3">{t(label)}</span>
                  <span
                    aria-hidden
                    className="sv-menu-rule absolute top-[9px] left-3 h-px w-6 bg-base-content/25"
                  />
                </p>
              )}
              <ul className="space-y-1">{items.map(row)}</ul>
            </div>
          ))}
        </div>
      </nav>
      <p className="sv-muted sv-menu-text max-md:hidden px-6 py-4 text-[13px] whitespace-nowrap">
        <Spaced>
          {`© ${new Date().getFullYear()} Storvify`}
          Admin
        </Spaced>
      </p>
    </div>
  );
}

/**
 * Den faste menu i venstre side fra md. Foldes med knappen i topbaren eller ved
 * at trække i kanten: menuen følger så musen og falder på plads, når man slipper.
 */
export function Sidebar({
  collapsed,
  onDrag,
  onSettle,
}: {
  collapsed: boolean;
  // Hvor langt kanten er fra sin plads, mens den trækkes (px).
  onDrag: (offset: number) => void;
  onSettle: (collapsed: boolean) => void;
}) {
  const aside = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  function showTip(next: Tip | null) {
    clearTimeout(timer.current);
    if (next && !tip) timer.current = window.setTimeout(() => setTip(next), TIP_DELAY);
    else if (next) setTip(next);
    // Et øjebliks nåde, så navnet kan glide videre til nabopunktet.
    else timer.current = window.setTimeout(() => setTip(null), 60);
  }

  function grab(event: ReactPointerEvent<HTMLDivElement>) {
    const node = aside.current;
    if (!node || event.button !== 0) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const from = event.clientX;
    const range = node.offsetWidth * 0.7;
    const start = collapsed ? 1 : 0;
    let rail = start;
    let moved = false;
    setTip(null);

    const move = ({ clientX }: PointerEvent) => {
      if (!moved && Math.abs(clientX - from) < 4) return;
      moved = true;
      rail = Math.min(1, Math.max(0, start - (clientX - from) / range));
      node.dataset.dragging = 'true';
      node.style.setProperty('--rail', String(rail));
      onDrag((start - rail) * range);
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      delete node.dataset.dragging;
      // Uden træk er det et klik på kanten, som folder menuen.
      onSettle(moved ? rail > 0.5 : !collapsed);
      node.style.removeProperty('--rail');
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  return (
    <aside
      ref={aside}
      data-collapsed={collapsed}
      className="sv-menu pointer-events-none fixed top-16 bottom-0 left-0 z-30 hidden w-60 md:block"
    >
      <div className="sv-menu-panel pointer-events-auto h-full bg-base-200">
        <Menu collapsed={collapsed} onTip={showTip} />
      </div>
      <div
        aria-hidden
        onPointerDown={grab}
        className="sv-menu-edge group pointer-events-auto absolute inset-y-0 -right-1.5 w-3 cursor-ew-resize touch-none"
      >
        <span className="absolute inset-y-0 right-1.5 w-px bg-line transition-colors duration-(--t-fast) group-hover:bg-base-content/40 group-active:bg-base-content/60" />
      </div>
      <AnimatePresence>
        {collapsed && tip && (
          <motion.span
            aria-hidden
            initial={{ opacity: 0, x: -4, y: tip.top - 64 }}
            animate={{ opacity: 1, x: 0, y: tip.top - 64 }}
            exit={{ opacity: 0, transition: { duration: duration.press } }}
            transition={{ duration: duration.fast, ease: ease.out, y: spring.snappy }}
            className="absolute top-0 left-20 -mt-[18px] flex h-9 items-center gap-2 rounded-xl bg-base-content px-3 text-[14px] font-medium whitespace-nowrap text-base-100"
          >
            {tip.label}
            {tip.count > 0 && <span className="tabular-nums opacity-80">{tip.count}</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </aside>
  );
}
