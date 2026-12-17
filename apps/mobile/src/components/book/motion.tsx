import Animated, { useReducedMotion } from 'react-native-reanimated';
import { View } from 'react-native';
import { useTheme } from '../../lib/theme';

// Små bevægelser til ventetiden i overblikket, som sv-now og trinnets bue i
// apps/app. Reanimateds CSS-animationer; står stille ved reduceret bevægelse.

const pulse = {
  from: { transform: [{ scale: 0.8 }] },
  to: { transform: [{ scale: 1.2 }] },
};

/** Prikken for det, der er i gang: pulserer blidt. */
export function NowDot({ size }: { size: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  return (
    <Animated.View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary },
        still
          ? null
          : {
              animationName: pulse,
              animationDuration: '1.2s',
              animationTimingFunction: 'ease-in-out',
              animationIterationCount: 'infinite',
              animationDirection: 'alternate',
            },
      ]}
    />
  );
}

const spin = { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } };

/** Buen, der løber rundt om trinnets prik, mens Storvify arbejder. */
export function WorkingArc({ size }: { size: number }) {
  const { colors } = useTheme();
  const still = useReducedMotion();
  if (still) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -2, left: -2 }}>
      <Animated.View
        style={{
          width: size + 4,
          height: size + 4,
          borderRadius: (size + 4) / 2,
          borderWidth: 2,
          borderColor: 'transparent',
          borderTopColor: colors.primary,
          animationName: spin,
          animationDuration: '900ms',
          animationTimingFunction: 'linear',
          animationIterationCount: 'infinite',
        }}
      />
    </View>
  );
}
