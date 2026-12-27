import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
// Kun versionsnummeret hentes, så resten af package.json ikke ender i bundlen.
import { version } from '../../../package.json';
import { useI18n } from '../../i18n/i18n';
import { LOGO_BOTTOM, LOGO_DOT, LOGO_MONO, LOGO_MONO_DARK, LOGO_TOP } from '../../lib/brand';
import { PageLoader } from './loader';

// Splash, mens appen venter på login og profil: en koral prik kører langs S'et
// som en pennespids, og ved halen lægger den logoets to prikker af ("Pennen").
// S'et er logoets egen sti i den lyse version (koral til crimson på creme).
// Alt regnes ud fra tiden, så den looper så længe den vises. Unmountes den og
// mountes igen med det samme (fx når RequireProfile skifter til ProfileGate),
// fortsætter den, hvor den var, i stedet for at starte forfra.

const SD =
  'M 72 25 C 66 17, 55 14, 45 15.5 C 32 17.5, 26 28, 31.5 37 C 37 46, 63 47.5, 69 58.5 C 75 69.5, 67 83.5, 51.5 84.5 C 42 85, 35 82, 30 77.5';
const SW = 12.5; // stregtykkelse
const R = SW / 2; // pennespidsens radius
const D1 = { x: 20.1, y: 68.2, r: 5.4 };
const D2 = { x: 13.5, y: 59.5, r: 3.5 };

// Tiderne herunder er i animationens egen tid. SPEED afspiller den hurtigere,
// så hele logoet er tegnet på 1,7 sekunder (ANIM / SPEED).
const SPEED = 2 / 1.7;
const ANIM = 2; // selve animationen
const HOLD = 0.8; // pause med færdigt logo før næste loop
const FADE = 0.4; // fade ud til sidst i hvert loop
const CYCLE = ANIM + HOLD;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eob = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);

// Delt mellem instanser, så et hurtigt skift eller en splash under
// StartupSplash ikke genstarter animationen. elapsed er animationens egen tid
// i sekunder og går højst MAX_STEP frem pr. billede: har appen travlt et
// øjeblik under opstarten, holder pennen en lille pause i stedet for at
// springe frem.
const MAX_STEP = 1 / 30;
let elapsed = 0;
let lastFrame = -1;
let lastUnmount = -Infinity;
let mounted = 0;

/** onDrawn kaldes én gang, når pennen har tegnet hele logoet. */
export function SplashScreen({ onDrawn }: { onDrawn?: () => void } = {}) {
  const { t } = useI18n();
  const onDrawnRef = useRef(onDrawn);
  useEffect(() => {
    onDrawnRef.current = onDrawn;
  }, [onDrawn]);
  const svgRef = useRef<SVGSVGElement>(null);
  const sRef = useRef<SVGPathElement>(null);
  const ballRef = useRef<SVGCircleElement>(null);
  const trail1Ref = useRef<SVGCircleElement>(null);
  const trail2Ref = useRef<SVGCircleElement>(null);
  const d1Ref = useRef<SVGCircleElement>(null);
  const d2Ref = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const s = sRef.current!;
    const svg = svgRef.current!;
    const ball = ballRef.current!;
    const trails = [trail1Ref.current!, trail2Ref.current!];
    const d1 = d1Ref.current!;
    const d2 = d2Ref.current!;

    const L = s.getTotalLength();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 240; i++) {
      const p = s.getPointAtLength((L * i) / 240);
      pts.push([p.x, p.y]);
    }
    const end = pts[pts.length - 1]!;
    const at = (q: number): [number, number] => {
      q = clamp01(q) * (pts.length - 1);
      const i = Math.min(pts.length - 2, Math.floor(q));
      const f = q - i;
      const a = pts[i]!;
      const b = pts[i + 1]!;
      return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
    };

    // Pennespidsen: langs S'et, derefter ud af halen og ind i første prik.
    const tip = (t: number) => {
      const p = eio(seg(t, -0.15, 1.0));
      if (t < 1.0) {
        const [x, y] = at(p);
        return { x, y, r: R, p, k: 0 };
      }
      const k = seg(t, 1.0, 1.24);
      return {
        x: lerp(end[0], D1.x, eo(k)),
        y: lerp(end[1], D1.y, eo(k)) - 4 * Math.sin(Math.PI * k),
        r: lerp(R, D1.r, eo(k)),
        p: 1,
        k,
      };
    };

    const render = (t: number, fade: number) => {
      const now = tip(t);
      const landed = t >= 1.24;
      s.style.strokeDashoffset = (1 - now.p).toFixed(4);
      s.style.opacity = now.p > 0.002 ? '1' : '0';

      ball.setAttribute('cx', now.x.toFixed(2));
      ball.setAttribute('cy', now.y.toFixed(2));
      ball.setAttribute('r', now.r.toFixed(2));
      ball.style.opacity = landed ? '0' : '1';
      ball.style.fill = now.k > 0 ? LOGO_BOTTOM : '';

      trails.forEach((el, i) => {
        const b = tip(t - 0.035 * (i + 1));
        el.setAttribute('cx', b.x.toFixed(2));
        el.setAttribute('cy', b.y.toFixed(2));
        el.setAttribute('r', (b.r * 0.92).toFixed(2));
        el.style.opacity = landed ? '0' : String((0.28 - i * 0.12) * Math.sin(Math.PI * seg(t, 0, 1.24)));
      });

      const k1 = seg(t, 1.24, 1.5);
      const sq = Math.sin(Math.PI * k1) * (1 - k1);
      d1.style.opacity = landed ? '1' : '0';
      d1.style.transform = `scale(${(1 + 0.14 * sq).toFixed(3)}, ${(1 - 0.12 * sq).toFixed(3)})`;

      const k2 = seg(t, 1.3, 1.62);
      const dx = lerp(D1.x - D2.x, 0, eo(k2));
      const dy = lerp(D1.y - D2.y, 0, eo(k2)) - 3 * Math.sin(Math.PI * k2);
      d2.style.opacity = k2 > 0 ? '1' : '0';
      d2.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${(k2 > 0 ? eob(k2) : 0).toFixed(3)})`;

      const sc = lerp(0.97, 1, eo(seg(t, 0, 1.3))) * (1 + 0.008 * Math.sin(t * 2.1 + 1));
      svg.style.transform = `scale(${sc.toFixed(4)})`;
      svg.style.opacity = String(fade);
    };

    if (mounted === 0) {
      lastFrame = -1;
      if (performance.now() - lastUnmount > 200) elapsed = 0;
    }
    mounted++;
    let raf = 0;
    let drawn = false;
    const stop = () => {
      cancelAnimationFrame(raf);
      mounted--;
      lastUnmount = performance.now();
      // Er der ikke kommet en ny splash efter 200 ms, er appen startet.
      if (mounted === 0) {
        setTimeout(() => {
          if (mounted === 0) bootDone = true;
        }, 200);
      }
    };

    // Med "reducer bevægelse" vises det færdige logo uden animation.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      render(ANIM, 1);
      return stop;
    }

    const frame = (ms: number) => {
      // Alle instanser får samme tidsstempel i samme billede, så tiden kun
      // tælles én gang.
      if (ms !== lastFrame) {
        if (lastFrame >= 0) elapsed += Math.min((ms - lastFrame) / 1000, MAX_STEP);
        lastFrame = ms;
      }
      const t = (elapsed * SPEED) % CYCLE;
      render(Math.min(t, ANIM), 1 - seg(t, CYCLE - FADE, CYCLE));
      if (!drawn && elapsed * SPEED >= ANIM) {
        drawn = true;
        onDrawnRef.current?.();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return stop;
  }, []);

  const dot = { transformBox: 'fill-box', transformOrigin: 'center', opacity: 0 } as const;

  return (
    <main role="status" aria-label={t('splash.loading')} className="relative grid min-h-dvh place-items-center bg-base-100">
      {/* viewBox er centreret om S'et (midte x = 50,75), ikke om hele logoet, så
          S'et står midt på skærmen, og de to prikker hænger ud til venstre. */}
      <svg ref={svgRef} viewBox="17 10.5 67.5 79.5" width={88} style={{ overflow: 'visible' }} aria-hidden="true">
        <defs>
          <linearGradient id="sv-splash-g" gradientUnits="userSpaceOnUse" x1="72" y1="20" x2="26" y2="80">
            <stop offset="0" stopColor={LOGO_TOP} />
            <stop offset="1" stopColor={LOGO_BOTTOM} />
          </linearGradient>
        </defs>
        <path
          ref={sRef}
          d={SD}
          pathLength={1}
          fill="none"
          stroke="url(#sv-splash-g)"
          strokeWidth={SW}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }}
        />
        <circle ref={d1Ref} cx={D1.x} cy={D1.y} r={D1.r} fill={LOGO_BOTTOM} style={dot} />
        <circle ref={d2Ref} cx={D2.x} cy={D2.y} r={D2.r} fill={LOGO_DOT} fillOpacity={0.8} style={dot} />
        <circle ref={trail2Ref} r={R} fill="url(#sv-splash-g)" style={{ opacity: 0 }} />
        <circle ref={trail1Ref} r={R} fill="url(#sv-splash-g)" style={{ opacity: 0 }} />
        <circle ref={ballRef} r={R} fill="url(#sv-splash-g)" style={{ opacity: 0 }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <img src={LOGO_MONO} alt="Storvify" className="h-[18px] dark:hidden" />
        <img src={LOGO_MONO_DARK} alt="Storvify" className="h-[18px] not-dark:hidden" />
        <p className="sv-muted text-[13px] tracking-wide">Version {version}</p>
      </div>
    </main>
  );
}

// Ligger over appen, til pennen har tegnet hele logoet, og toner så ud. Login
// tjekkes ofte på under 0,1 sekund, så uden den kan man ikke nå at se
// splashen. Den vises første gang appen åbnes i en fane og ved hver
// genindlæsning, så animationen kører færdig i stedet for at blive afbrudt.
// Kommer man tilbage til appen i samme fane på anden vis (fx fra betalingen),
// vises splashen kun, mens der faktisk loades. Med "reducer bevægelse"
// springes den over.
const SEEN_KEY = 'sv-startup-splash';

function seenThisTab() {
  try {
    return sessionStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

function isReload() {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload';
}

// Appen starter, når den åbnes første gang i fanen eller genindlæses. Så længe
// der indlæses i den opstart, vises S'et. Starten er ovre, når der ikke har
// været en splash på skærmen i 200 ms (sat i SplashScreen); derefter viser
// sider, der venter på data, den almindelige loader (LoadingScreen).
let bootDone = seenThisTab() && !isReload();

/** Til en side, der venter på data: S'et under opstarten, ellers den almindelige loader. */
export function LoadingScreen() {
  const [boot] = useState(() => !bootDone);
  return boot ? <SplashScreen /> : <PageLoader />;
}

// En <dialog> ligger over alt andet, også splashen, så en modal, der åbner af sig
// selv ved opstart, venter med useStarted, til splashen er væk.
let started = false;
const waiting = new Set<() => void>();
const onStarted = (notify: () => void) => {
  waiting.add(notify);
  return () => void waiting.delete(notify);
};

/** Om opstartens splash er væk, så siden kan ses. */
export function useStarted(): boolean {
  return useSyncExternalStore(onStarted, () => started);
}

export function StartupSplash() {
  const [phase, setPhase] = useState<'show' | 'drawn' | 'fade' | 'gone'>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches || bootDone ? 'gone' : 'show',
  );

  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Uden sessionStorage vises den bare igen næste gang.
    }
  }, []);

  // Den toner først ud, når logoet er tegnet færdigt, også hvis animationen
  // har holdt pause undervejs.
  useEffect(() => {
    if (phase !== 'drawn' && phase !== 'fade') return;
    const id = setTimeout(() => setPhase(phase === 'drawn' ? 'fade' : 'gone'), phase === 'drawn' ? 100 : 300);
    return () => clearTimeout(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'gone') return;
    started = true;
    waiting.forEach((notify) => notify());
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] transition-opacity duration-300 ${phase === 'fade' ? 'pointer-events-none opacity-0' : ''}`}
    >
      <SplashScreen onDrawn={() => setPhase('drawn')} />
    </div>
  );
}
