import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const wave = {
  '0%': { transform: [{ scaleY: 0.3 }] },
  '50%': { transform: [{ scaleY: 1 }] },
  '100%': { transform: [{ scaleY: 0.3 }] },
};

/**
 * Lydbølgen, der viser, at en bog er i gang: fem streger, der rejser sig og
 * falder roligt efter hinanden fra venstre. På pause halvt så hurtigt og
 * dæmpet (docs/STYLEGUIDE.md, "Afspilleren").
 */
export function SoundWave({ playing, color, height }: { playing: boolean; color: string; height: number }) {
  const still = useReducedMotion();
  const duration = playing ? 1800 : 3600;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height, opacity: playing ? 1 : 0.6 }}
      className="flex-row items-center gap-[3px]"
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <Animated.View
          key={i}
          style={[
            { width: 3, height, borderRadius: 2, backgroundColor: color },
            still
              ? { transform: [{ scaleY: 0.6 }] }
              : {
                  animationName: wave,
                  animationDuration: duration,
                  animationDelay: -duration * ((5 - i) / 5),
                  animationTimingFunction: 'ease-in-out',
                  animationIterationCount: 'infinite',
                },
          ]}
        />
      ))}
    </View>
  );
}
