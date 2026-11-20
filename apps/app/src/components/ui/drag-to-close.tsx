import { animate, useDragControls, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { useCallback, useRef, useSyncExternalStore, type PointerEvent } from 'react';

// Et ark skal trækkes langt ned, før det lukker, så et kort træk, et hurtigt
// slag eller en rulning ikke lukker det ved et uheld: mindst 25 % af arkets
// højde og mindst 120 px, målt fra der, hvor fingeren rørte arket.
// Hastigheden tæller ikke.
const SHARE = 0.25;
const MIN_PX = 120;
// Arket står stille, til fingeren er flyttet så langt nedad, så et tryk eller
// en lille bevægelse ikke flytter det.
const BUFFER = 16;
// Her starter et træk aldrig: felter, tidslinjen og indhold, der selv ruller.
const NO_DRAG = 'input, textarea, select, [data-no-drag]';

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (change) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', change);
      return () => list.removeEventListener('change', change);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// Slippes fingeren over en knap efter et træk, må knappen ikke trykkes. Klikket
// kommer lige efter pointerup, så lytteren lever kun til næste tick og kan
// ikke sluge et senere tryk.
function swallowClickAfterDrag() {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true });
  window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
}

/**
 * Træk ned for at lukke et ark eller en modal på mobil (docs/STYLEGUIDE.md,
 * "Ark og modaler"). `sheet` spredes på arkets `motion.div`, `handle` på det
 * område, man trækker i (håndtaget og toppen), så indholdet kan rulle frit.
 * Med `anywhere` kan hele arket trækkes, undtagen felter og `[data-no-drag]`.
 * Arket står stille de første 16 px, følger så fingeren og glider tilbage,
 * hvis trækket er for kort. `query` er, hvornår arket er et bundark.
 */
export function useDragToClose(
  onClose: () => void,
  { query = '(max-width: 639px)', anywhere = false }: { query?: string; anywhere?: boolean } = {},
) {
  const mobile = useMedia(query);
  const controls = useDragControls();
  // Fingerens afstand. Arket tegnes BUFFER px længere oppe, så det står stille først.
  const y = useMotionValue(0);
  const shown = useTransform(y, (value) => Math.max(0, value - BUFFER));
  const sheetRef = useRef<HTMLElement | null>(null);

  const onDragEnd = useCallback(
    (_: unknown, info: PanInfo) => {
      if (info.offset.y > BUFFER) swallowClickAfterDrag();
      const height = sheetRef.current?.offsetHeight ?? window.innerHeight;
      const threshold = Math.max(MIN_PX, height * SHARE);
      if (info.offset.y < threshold) {
        void animate(y, 0, { type: 'spring', stiffness: 500, damping: 40 });
        return;
      }
      // Ud af skærmen først, så luk. y nulstilles, når arkets egen lukning er
      // forbi, så det ikke springer op igen undervejs.
      void animate(y, window.innerHeight + BUFFER, { duration: 0.2, ease: 'easeIn' }).then(() => {
        onClose();
        window.setTimeout(() => y.set(0), 450);
      });
    },
    [onClose, y],
  );

  const begin = (event: PointerEvent) => {
    if (!mobile || event.button !== 0) return;
    if ((event.target as Element).closest(NO_DRAG)) return;
    controls.start(event);
  };

  // Ingen rulning eller tekstmarkering, hvor man kan trække.
  const still = mobile ? { touchAction: 'none' as const, userSelect: 'none' as const } : {};

  return {
    mobile,
    sheet: {
      // Callback-ref, så arket kan være et hvilket som helst element (div, form, section).
      ref: (element: HTMLElement | null) => {
        sheetRef.current = element;
      },
      drag: mobile ? ('y' as const) : false,
      dragControls: controls,
      dragListener: false,
      dragConstraints: { top: 0, bottom: 0 },
      dragElastic: { top: 0, bottom: 1 },
      dragMomentum: false,
      // Trækket ændrer y (fingeren); arket tegnes med `shown`.
      _dragY: y,
      onDragEnd,
      ...(anywhere ? { onPointerDown: begin } : {}),
      style: anywhere ? { y: shown, ...still } : { y: shown },
    },
    handle: {
      onPointerDown: begin,
      style: mobile ? still : undefined,
    },
  };
}

/** Håndtaget øverst i et ark: den lille streg, som også er et sted at trække. */
export function SheetHandle({ className = 'bg-base-300' }: { className?: string }) {
  return <span aria-hidden className={`block h-[5px] w-10 rounded-full ${className}`} />;
}
