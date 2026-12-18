import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useI18n } from '../../i18n/i18n';
import { LOGO_BOTTOM, LOGO_DOT, LOGO_TOP } from '../../lib/brand';

// Loaderen, som Loader i apps/app (components/ui/loader.tsx): samme streg og
// farver som logoets S, en bue fra koral (forrest) til crimson (bagerst), med
// logoets to prikker efter halen, der drejer rundt. Splashen bruges kun ved
// opstart; denne bruges alle andre steder.
//
//   <Loader />                 32 pt
//   <Loader size={20} />       fx i en knap

// Et punkt på cirklen (centrum 24,24, radius 18) ved vinkel a i grader.
const on = (a: number) => {
  const r = (a * Math.PI) / 180;
  return { cx: +(24 + 18 * Math.cos(r)).toFixed(2), cy: +(24 + 18 * Math.sin(r)).toFixed(2) };
};

export function Loader({
  size = 32,
  // Sæt til false, når loaderen sidder i noget, der allerede siger, at der indlæses (fx en knap).
  label = true,
}: {
  size?: number;
  label?: boolean;
}) {
  const { t } = useI18n();
  const id = `sv-loader-${useId().replace(/:/g, '')}`;
  const still = useReducedMotion();
  const turn = useSharedValue(0);

  // Langsommere med reduceret bevægelse, som på web.
  useEffect(() => {
    turn.value = withRepeat(withTiming(1, { duration: still ? 2400 : 900, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [still, turn]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }));

  return (
    <View
      accessible={label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label ? t('splash.loading') : undefined}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <Animated.View style={[{ width: size, height: size }, spin]}>
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Defs>
            <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="10.84" y1="11.72" x2="42" y2="24">
              <Stop offset="0" stopColor={LOGO_TOP} />
              <Stop offset="1" stopColor={LOGO_BOTTOM} />
            </LinearGradient>
          </Defs>
          {/* Buen går med uret fra 0° (halen) til 223° (hovedet), så hovedet fører, når den drejer. */}
          <Path
            d="M 42 24 A 18 18 0 1 1 10.84 11.72"
            fill="none"
            stroke={`url(#${id})`}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <Circle {...on(-28)} r={3.6} fill={LOGO_BOTTOM} />
          <Circle {...on(-52)} r={2.4} fill={LOGO_DOT} fillOpacity={0.8} />
        </Svg>
      </Animated.View>
    </View>
  );
}
