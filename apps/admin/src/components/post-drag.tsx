import type { AdminPost } from '@storvify/shared';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
} from 'motion/react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import { duration, ease, spring } from '../lib/motion';
import { at, CARD_HEIGHT, HOUR_HEIGHT, minutesOf, movable, SNAP_MINUTES } from './calendar-parts';
import { localDay } from '../lib/dates';

// Træk i uge- og dagsvisningen. Kortet, man ser under fingeren, er en kopi, der
// ligger over siden og følger 1:1; kortet i gitteret bliver stående dæmpet.
// Under trækket tegnes kun kopien og målfeltet om, ikke gitteret.

const MOUSE_SLACK = 4;
const TOUCH_SLACK = 8;
const TOUCH_HOLD = 250;
const EDGE = 48;
const MAX_SPEED = 400;
const TOPBAR = 64;

/** Hvor kortet lander: kolonnen og minuttet på døgnet. ok er falsk for tid, der er gået. */
export interface DropTarget {
  index: number;
  minutes: number;
  ok: boolean;
}

interface Lifted {
  post: AdminPost;
  // land: på vej til sin nye plads. back: på vej hjem igen.
  phase: 'drag' | 'land' | 'back';
  height: number;
  compact: boolean;
  // Punktet i kortet, man holder i. Kortet vokser ud fra det.
  origin: string;
}

interface Session {
  post: AdminPost;
  card: HTMLElement;
  kind: 'pointer' | 'keys';
  touch: boolean;
  lifted: boolean;
  start: { x: number; y: number };
  base: { x: number; y: number };
  pointer: { x: number; y: number };
  cleanup: () => void;
}

const lastMinute = 24 * 60 - SNAP_MINUTES;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export function usePostDrag({
  days,
  columns,
  scroller,
  onDrop,
  announce,
}: {
  // Kolonnernes dage (YYYY-MM-DD).
  days: string[];
  // Fladen med dagenes kolonner, uden timerne til venstre.
  columns: RefObject<HTMLElement | null>;
  scroller: RefObject<HTMLElement | null>;
  onDrop: (post: AdminPost, to: Date) => void;
  announce: (step: 'lifted' | 'moved' | 'past' | 'cancelled', at: Date) => void;
}) {
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const target = useMotionValue<DropTarget | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const width = useMotionValue(0);
  const scale = useMotionValue(1);
  const glow = useMotionValue(0);
  const still = useReducedMotion();
  const session = useRef<Session | null>(null);
  const running = useRef<{ stop: () => void }[]>([]);

  useEffect(
    () => () => {
      session.current?.cleanup();
      for (const animation of running.current) animation.stop();
    },
    [],
  );

  const timing = (seconds: number) => ({ duration: still ? 0 : seconds, ease: ease.out });
  const settle = still ? { duration: 0 } : spring.drag;
  const halt = () => {
    for (const animation of running.current) animation.stop();
    running.current = [];
  };

  const dateOf = ({ index, minutes }: DropTarget) => at(days[index]!, minutes);
  const cardOf = (id: string) => columns.current?.querySelector<HTMLElement>(`[data-post="${id}"]`);

  function aim(index: number, minutes: number) {
    const last = target.get();
    if (last?.index === index && last.minutes === minutes) return;
    target.set({ index, minutes, ok: at(days[index]!, minutes) > new Date() });
  }

  function lift(current: Session) {
    halt();
    const landing = lifted?.post.id === current.post.id;
    const box = current.card.getBoundingClientRect();
    // Griber man kortet, mens det lander, fortsætter det derfra, hvor det er.
    current.base = landing ? { x: x.get(), y: y.get() } : { x: box.left, y: box.top };
    if (!landing) {
      width.set(box.width);
      scale.set(1);
      glow.set(0);
    }
    x.set(current.base.x);
    y.set(current.base.y);
    current.lifted = true;
    document.documentElement.classList.toggle('sv-grabbing', current.kind === 'pointer');
    setLifted({
      post: current.post,
      phase: 'drag',
      height: box.height,
      compact: current.card.dataset.compact === 'true',
      origin:
        current.kind === 'keys'
          ? 'center'
          : `${current.start.x - current.base.x}px ${current.start.y - current.base.y}px`,
    });
    running.current = [
      animate(scale, still ? 1 : 1.03, timing(duration.fast)),
      animate(glow, 1, timing(duration.fast)),
    ];
  }

  /** Kopien under fingeren og feltet, den ville lande på. */
  function follow(current: Session) {
    const { base, start, pointer } = current;
    x.set(base.x + pointer.x - start.x);
    y.set(base.y + pointer.y - start.y);
    const area = columns.current?.getBoundingClientRect();
    const view = scroller.current?.getBoundingClientRect();
    if (!area || !view) return;
    const outside =
      pointer.x < view.left ||
      pointer.x > view.right ||
      pointer.y < view.top - EDGE ||
      pointer.y > view.bottom + EDGE;
    if (outside) {
      target.set(null);
      return;
    }
    const index = clamp(
      Math.floor(((pointer.x - area.left) / area.width) * days.length),
      0,
      days.length - 1,
    );
    const raw = ((y.get() - area.top) / HOUR_HEIGHT) * 60;
    aim(index, clamp(Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES, 0, lastMinute));
  }

  /** Tæt på en kant ruller gitteret, hurtigere jo tættere man er. */
  function autoScroll(current: Session) {
    const node = scroller.current;
    const wide = node?.closest<HTMLElement>('[data-scroll-x]');
    if (!node || !wide) return;
    const { pointer } = current;
    const push = (at: number, low: number, high: number) =>
      at < low + EDGE
        ? -Math.min(1, (low + EDGE - at) / EDGE)
        : at > high - EDGE
          ? Math.min(1, (at - high + EDGE) / EDGE)
          : 0;
    const box = node.getBoundingClientRect();
    const wideBox = wide.getBoundingClientRect();
    const before = [node.scrollTop, wide.scrollLeft];
    node.scrollBy({
      top:
        push(pointer.y, Math.max(box.top, TOPBAR), Math.min(box.bottom, window.innerHeight)) * 12,
    });
    wide.scrollBy({ left: push(pointer.x, wideBox.left, wideBox.right) * 12 });
    if (node.scrollTop !== before[0] || wide.scrollLeft !== before[1]) follow(current);
  }

  function end(current: Session, drop: boolean) {
    current.cleanup();
    session.current = null;
    document.documentElement.classList.remove('sv-grabbing');
    if (!current.lifted) return;
    const { post } = current;
    const goal = target.get();
    const valid = drop && goal?.ok;
    halt();
    // Med det samme, så kortets nye plads kan måles, før kopien slippes.
    flushSync(() => {
      setLifted((was) => was && { ...was, phase: valid ? 'land' : 'back' });
      if (valid) onDrop(post, dateOf(goal));
    });
    target.set(null);
    if (!valid) announce('cancelled', new Date(post.scheduledAt));

    const card = cardOf(post.id);
    const box = card?.getBoundingClientRect();
    if (!card || !box) {
      setLifted(null);
      return;
    }
    setLifted((was) => was && { ...was, compact: card.dataset.compact === 'true' });
    // Farten fra hånden tages med, men ikke så meget, at kortet skyder forbi.
    const glide = (value: MotionValue<number>) =>
      valid
        ? { ...settle, velocity: clamp(value.getVelocity(), -MAX_SPEED, MAX_SPEED) }
        : timing(duration.base);
    const moves = [
      animate(x, box.left, glide(x)),
      animate(y, box.top, glide(y)),
      animate(width, box.width, glide(width)),
      animate(scale, 1, timing(duration.base)),
      animate(glow, 0, timing(duration.slow)),
    ];
    running.current = moves;
    if (current.kind === 'keys') card.focus({ preventScroll: true });
    void Promise.all(moves.slice(0, 4)).then(() => {
      // Et nyt greb har stoppet landingen og ejer nu kopien.
      if (running.current === moves) setLifted(null);
    });
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>, post: AdminPost) {
    if (event.button !== 0 || session.current || !movable(post)) return;
    const { pointerId, clientX, clientY, pointerType, currentTarget: card } = event;
    const point = { x: clientX, y: clientY };
    const touch = pointerType !== 'mouse';
    let frame = 0;
    let hold = 0;

    const begin = () => {
      lift(current);
      const loop = () => {
        autoScroll(current);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    };
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      current.pointer = { x: move.clientX, y: move.clientY };
      if (!current.lifted) {
        const far = Math.hypot(move.clientX - point.x, move.clientY - point.y);
        // En finger, der flytter sig med det samme, vil rulle siden.
        if (touch) return far > TOUCH_SLACK ? end(current, false) : undefined;
        if (far < MOUSE_SLACK) return;
        begin();
      }
      follow(current);
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return;
      if (current.lifted) {
        // Klikket efter et træk må hverken åbne opslaget eller lave et nyt.
        const swallow = (click: MouseEvent) => {
          click.stopPropagation();
          click.preventDefault();
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60);
      }
      end(current, up.type === 'pointerup');
    };
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== 'Escape' || !current.lifted) return;
      key.stopPropagation();
      end(current, false);
    };
    const onTouchMove = (move: TouchEvent) =>
      current.lifted && move.cancelable && move.preventDefault();

    const current: Session = {
      post,
      card,
      kind: 'pointer',
      touch,
      lifted: false,
      start: point,
      base: point,
      pointer: point,
      cleanup: () => {
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('keydown', onKey, { capture: true });
        window.removeEventListener('touchmove', onTouchMove);
      },
    };
    session.current = current;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    if (touch) {
      hold = window.setTimeout(() => {
        begin();
        follow(current);
      }, TOUCH_HOLD);
    }
  }

  // Tastatur: mellemrum løfter og slipper, pilene flytter, Escape fortryder.
  function onKeyDown(event: ReactKeyboardEvent<HTMLElement>, post: AdminPost) {
    const current = session.current;
    const take = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (current?.kind !== 'keys') {
      if (event.key !== ' ' || current || !movable(post)) return;
      take();
      if (event.repeat) return;
      const from = new Date(post.scheduledAt);
      const point = { x: 0, y: 0 };
      const next: Session = {
        post,
        card: event.currentTarget,
        kind: 'keys',
        touch: false,
        lifted: false,
        start: point,
        base: point,
        pointer: point,
        cleanup: () => undefined,
      };
      session.current = next;
      lift(next);
      aim(days.indexOf(localDay(from)), Math.min(lastMinute, minutesOf(from)));
      announce('lifted', from);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      take();
      if (!event.repeat) end(current, true);
      return;
    }
    if (event.key === 'Escape') {
      take();
      end(current, false);
      return;
    }
    const was = target.get();
    const step = {
      ArrowUp: [0, -SNAP_MINUTES],
      ArrowDown: [0, SNAP_MINUTES],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[event.key];
    if (!step || !was) return;
    take();
    const index = clamp(was.index + step[0]!, 0, days.length - 1);
    // Et opslag, der står skævt, lander først på nærmeste kvarter.
    const minutes = clamp(
      Math.round((was.minutes + step[1]!) / SNAP_MINUTES) * SNAP_MINUTES,
      0,
      lastMinute,
    );
    aim(index, minutes);
    const goal = target.get()!;
    announce(goal.ok ? 'moved' : 'past', dateOf(goal));

    const node = scroller.current;
    const area = columns.current;
    if (!node || !area) return;
    const top = (minutes / 60) * HOUR_HEIGHT;
    if (top < node.scrollTop + EDGE) node.scrollTo({ top: top - EDGE });
    if (top + CARD_HEIGHT > node.scrollTop + node.clientHeight - EDGE)
      node.scrollTo({ top: top + CARD_HEIGHT + EDGE - node.clientHeight });
    const box = area.getBoundingClientRect();
    running.current.push(
      animate(x, box.left + (index * box.width) / days.length + 3, timing(0.12)),
      animate(y, box.top + top, timing(0.12)),
    );
  }

  return {
    lifted,
    target,
    /** Sandt, mens en finger holder et kort: så må langt tryk ikke åbne menuen. */
    holding: () => !!session.current?.touch,
    /** Til kortet i gitteret. */
    bind: (post: AdminPost) => ({
      'data-post': post.id,
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => onPointerDown(event, post),
      onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => onKeyDown(event, post),
      // Firefox klikker på en knap, når mellemrum slippes.
      onKeyUp: (event: ReactKeyboardEvent<HTMLElement>) =>
        event.key === ' ' && movable(post) && event.preventDefault(),
      onBlur: () => {
        if (session.current?.kind === 'keys') end(session.current, false);
      },
    }),
    layer: { x, y, width, scale, glow },
  };
}

/** Kopien, der trækkes. Ligger over hele siden, så gitteret ikke beskærer den. */
export function DragLayer({
  drag: { lifted, layer, target },
  children,
}: {
  drag: ReturnType<typeof usePostDrag>;
  children: (lifted: Lifted, target: DropTarget | null) => ReactNode;
}) {
  if (!lifted) return null;
  return createPortal(
    <motion.div
      aria-hidden
      style={{
        x: layer.x,
        y: layer.y,
        width: layer.width,
        scale: layer.scale,
        height: lifted.height,
        transformOrigin: lifted.origin,
      }}
      className="pointer-events-none fixed top-0 left-0 z-30"
    >
      <motion.span
        style={{ opacity: layer.glow }}
        className="absolute inset-0 rounded-lg shadow-(--shadow-lift)"
      />
      <Watch value={target}>{(goal) => children(lifted, goal)}</Watch>
    </motion.div>,
    document.body,
  );
}

/** Tegner kun sit eget indhold om, når målet skifter. */
function Watch({
  value,
  children,
}: {
  value: MotionValue<DropTarget | null>;
  children: (target: DropTarget | null) => ReactNode;
}) {
  const [current, setCurrent] = useState(() => value.get());
  useMotionValueEvent(value, 'change', setCurrent);
  return children(current);
}

/** Det stiplede felt, hvor kortet lander, og et svagt lys i kolonnen. */
export function DropField({
  target,
  count,
  label,
}: {
  target: MotionValue<DropTarget | null>;
  count: number;
  label: (target: DropTarget) => string;
}) {
  return (
    <Watch value={target}>
      {(goal) => (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10">
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              style={{ left: `${(i * 100) / count}%`, width: `${100 / count}%` }}
              className={`absolute inset-y-0 bg-primary/6 transition-opacity duration-(--t-fast) ${goal?.ok && goal.index === i ? '' : 'opacity-0'}`}
            />
          ))}
          {goal?.ok && (
            <div
              style={{
                width: `${100 / count}%`,
                height: CARD_HEIGHT,
                transform: `translate(${goal.index * 100}%, ${(goal.minutes / 60) * HOUR_HEIGHT}px)`,
              }}
              className="absolute top-0 left-0 px-1 transition-transform duration-120 ease-(--ease-out)"
            >
              <div className="h-full rounded-lg border-2 border-dashed border-primary/50 bg-primary/10 px-2 py-1 text-[13px] font-bold tabular-nums">
                {label(goal)}
              </div>
            </div>
          )}
        </div>
      )}
    </Watch>
  );
}
