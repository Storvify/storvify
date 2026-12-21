import Constants from 'expo-constants';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { useI18n } from '../../i18n/i18n';
import { LOGO_BOTTOM, LOGO_DOT, LOGO_TOP } from '../../lib/brand';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

// Opstarten, som StartupSplash i apps/app (components/ui/splash-screen.tsx): en
// koral prik kører langs S'et som en pennespids og lægger logoets to prikker af
// ved halen. Samme sti, tider og kurver som på web. Spiller én gang, når appen
// åbnes, og toner ud, når logoet er tegnet, og appen er klar.

// S'ets kurver: startpunktet, og så to styrepunkter og et slutpunkt ad gangen.
const CURVES = [
  72, 25, 66, 17, 55, 14, 45, 15.5, 32, 17.5, 26, 28, 31.5, 37, 37, 46, 63, 47.5, 69, 58.5, 75, 69.5, 67, 83.5, 51.5,
  84.5, 42, 85, 35, 82, 30, 77.5,
];
const SD = `M ${CURVES.slice(0, 2).join(' ')} C ${CURVES.slice(2).join(' ')}`;
const SW = 12.5; // stregtykkelse
const R = SW / 2; // pennespidsens radius
const D1 = { x: 20.1, y: 68.2, r: 5.4 };
const D2 = { x: 13.5, y: 59.5, r: 3.5 };

// Tiderne er i animationens egen tid. SPEED afspiller den hurtigere, så logoet
// er tegnet på 1,7 sekunder. Har telefonen travlt, holder pennen en lille pause
// (MAX_STEP pr. billede) i stedet for at springe frem.
const SPEED = 2 / 1.7;
const ANIM = 2;
const MAX_STEP = 1 / 30;

// Punkter med lige stor afstand langs S'et (getPointAtLength findes ikke her).
const STEPS = 120;
const { length: LENGTH, points: POINTS } = measure();

function measure() {
  const fine: { x: number; y: number; at: number }[] = [{ x: CURVES[0]!, y: CURVES[1]!, at: 0 }];
  for (let i = 0; i + 7 < CURVES.length; i += 6) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = CURVES.slice(i, i + 8) as [
      number, number, number, number, number, number, number, number,
    ];
    for (let j = 1; j <= 100; j++) {
      const u = j / 100;
      const v = 1 - u;
      const x = v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3;
      const y = v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3;
      const last = fine[fine.length - 1]!;
      fine.push({ x, y, at: last.at + Math.hypot(x - last.x, y - last.y) });
    }
  }
  const total = fine[fine.length - 1]!.at;
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const { x, y } = fine.find((p) => p.at >= (total * i) / STEPS) ?? fine[fine.length - 1]!;
    points.push({ x, y });
  }
  return { length: total, points };
}

function seg(t: number, a: number, b: number) {
  'worklet';
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}
function lerp(a: number, b: number, p: number) {
  'worklet';
  return a + (b - a) * p;
}
function easeOut(x: number) {
  'worklet';
  return 1 - Math.pow(1 - x, 3);
}
function easeInOut(x: number) {
  'worklet';
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
function easeOutBack(x: number) {
  'worklet';
  return 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);
}

// Hvor langt S'et er tegnet til tiden t, fra 0 til 1.
function drawnTo(t: number) {
  'worklet';
  return easeInOut(seg(t, -0.15, 1));
}

// Pennespidsen: langs S'et, derefter ud af halen og ind i den første prik.
function tip(t: number) {
  'worklet';
  if (t < 1) {
    const q = drawnTo(t) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(q));
    const a = POINTS[i]!;
    const b = POINTS[i + 1]!;
    return { x: lerp(a.x, b.x, q - i), y: lerp(a.y, b.y, q - i), r: R };
  }
  const k = seg(t, 1, 1.24);
  const end = POINTS[STEPS]!;
  return {
    x: lerp(end.x, D1.x, easeOut(k)),
    y: lerp(end.y, D1.y, easeOut(k)) - 4 * Math.sin(Math.PI * k),
    r: lerp(R, D1.r, easeOut(k)),
  };
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** Ligger over appen. `ready`: skrifter og session er hentet, så appen kan vises. */
export function StartupSplash({ ready }: { ready: boolean }) {
  // Med "reducer bevægelse" står logoet færdigtegnet fra start.
  const still = useReducedMotion();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return <Pen ready={ready} still={still} onGone={() => setGone(true)} />;
}

function Pen({ ready, still, onGone }: { ready: boolean; still: boolean; onGone: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [drawn, setDrawn] = useState(still);
  const time = useSharedValue(still ? ANIM : 0);
  const opacity = useSharedValue(1);

  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (time.value >= ANIM) return;
    time.value = Math.min(ANIM, time.value + Math.min((timeSincePreviousFrame ?? 0) / 1000, MAX_STEP) * SPEED);
    if (time.value >= ANIM) runOnJS(setDrawn)(true);
  }, false);

  useEffect(() => {
    if (!drawn || !ready) return;
    const fade = setTimeout(() => {
      opacity.value = withTiming(0, { duration: 300 });
    }, 100);
    const end = setTimeout(onGone, 420);
    return () => {
      clearTimeout(fade);
      clearTimeout(end);
    };
    // onGone er ny ved hver tegning, men gør det samme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, ready]);

  const fading = useAnimatedStyle(() => ({ opacity: opacity.value }));
  // Navnet i bunden toner ind med pennen, så det ikke springer frem efter telefonens tomme startskærm.
  const signing = useAnimatedStyle(() => ({ opacity: easeOut(seg(time.value, 0, 0.5)) }));
  const growing = useAnimatedStyle(() => ({ transform: [{ scale: lerp(0.97, 1, easeOut(seg(time.value, 0, 1.3))) }] }));
  const line = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - drawnTo(time.value)),
    opacity: time.value > 0 ? 1 : 0,
  }));
  const ball = useAnimatedProps(() => {
    const { x, y, r } = tip(time.value);
    return { cx: x, cy: y, r, opacity: time.value > 0 && time.value < 1.24 ? 1 : 0 };
  });
  const first = useAnimatedProps(() => {
    const k = seg(time.value, 1.24, 1.5);
    const squash = Math.sin(Math.PI * k) * (1 - k);
    return {
      rx: D1.r * (1 + 0.14 * squash),
      ry: D1.r * (1 - 0.12 * squash),
      opacity: time.value >= 1.24 ? 1 : 0,
    };
  });
  const second = useAnimatedProps(() => {
    const k = seg(time.value, 1.3, 1.62);
    return {
      cx: lerp(D1.x, D2.x, easeOut(k)),
      cy: lerp(D1.y, D2.y, easeOut(k)) - 3 * Math.sin(Math.PI * k),
      r: k > 0 ? D2.r * easeOutBack(k) : 0,
    };
  });

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('splash.loading')}
      // Pennen begynder først, når telefonens egen startskærm er væk.
      onLayout={() => {
        SplashScreen.hide();
        clock.setActive(true);
      }}
      style={[
        { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.base100 },
        fading,
      ]}
      className="items-center justify-center"
    >
      <Animated.View style={growing}>
        {/* Udsnittet er centreret om S'et, ikke hele logoet, så prikkerne hænger ud til venstre. */}
        <Svg width={116.7} height={117.3} viewBox="6 5.25 89.5 90">
          <Defs>
            <LinearGradient id="pen" gradientUnits="userSpaceOnUse" x1="72" y1="20" x2="26" y2="80">
              <Stop offset="0" stopColor={LOGO_TOP} />
              <Stop offset="1" stopColor={LOGO_BOTTOM} />
            </LinearGradient>
          </Defs>
          <AnimatedPath
            animatedProps={line}
            d={SD}
            fill="none"
            stroke="url(#pen)"
            strokeWidth={SW}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[LENGTH, LENGTH + SW]}
          />
          <AnimatedEllipse animatedProps={first} cx={D1.x} cy={D1.y} fill={LOGO_BOTTOM} />
          <AnimatedCircle animatedProps={second} fill={LOGO_DOT} fillOpacity={0.8} />
          <AnimatedCircle animatedProps={ball} fill="url(#pen)" />
        </Svg>
      </Animated.View>
      <Animated.View
        className="absolute inset-x-0 bottom-0 items-center gap-1.5"
        style={[{ paddingBottom: Math.max(24, insets.bottom) }, signing]}
      >
        {/* Ensfarvet: bordeaux på lys og creme på mørk. */}
        <Image
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          source={require('../../../assets/logo-lys.png')}
          resizeMode="contain"
          style={{ width: 68, height: 20, tintColor: colors.primary }}
        />
        {/* Skriften er først hentet, når appen er klar. Linjen holder sin plads imens. */}
        <Text variant="bodySm" muted className="text-[13px] leading-[18px]" style={{ opacity: ready ? 1 : 0 }}>
          {t('mobile.splash.version', { version: Constants.expoConfig?.version ?? '' })}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
