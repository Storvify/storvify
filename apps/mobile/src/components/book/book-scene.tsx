import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Text } from '../ui/text';

// Scenen, hvor kort glider ind i en bog, der skrives (BookScene i
// apps/app/src/components/book/flow.tsx). Den står i overblikket i kortets
// sted, mens vi læser svarene, lægger kapitlerne og skriver bogen. Alle mål er
// andele af scenens bredde (cqw på web), så den skalerer med skærmen.

// Hvor kortene starter, og hvor langt de glider ned i bogen, i % af bredden.
const CHIPS: { side: 'left' | 'right'; x: number; top: number; dx: number; dy: number }[] = [
  { side: 'left', x: 2, top: 0, dx: 26, dy: 44 },
  { side: 'right', x: 2, top: 5, dx: -26, dy: 41 },
  { side: 'left', x: 12, top: 17, dx: 18, dy: 33 },
  { side: 'right', x: 10, top: 21, dx: -18, dy: 30 },
  { side: 'left', x: 0, top: 32, dx: 28, dy: 21 },
  { side: 'right', x: 0, top: 35, dx: -28, dy: 19 },
];

const LEFT_LINES = [100, 84, 100, 60, 100, 72];
const RIGHT_LINES = [100, 90, 100, 76, 100, 50];

// Kortet dukker op, står lidt og glider så ned i bogen (sv-chip-drift).
function drift(dx: number, dy: number) {
  const gone = { opacity: 0, transform: [{ translateX: dx }, { translateY: dy }, { scale: 0.4 }] };
  return {
    '0%': { opacity: 0, transform: [{ translateX: 0 }, { translateY: 10 }, { scale: 1 }] },
    '10%': { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    '45%': { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    '70%': gone,
    '100%': gone,
  };
}

// Linjerne på højre side skrives og viskes ud (sv-line-grow).
const grow = {
  '0%': { transform: [{ scaleX: 0 }] },
  '12%': { transform: [{ scaleX: 1 }] },
  '88%': { transform: [{ scaleX: 1 }] },
  '100%': { transform: [{ scaleX: 0 }] },
};

export function BookScene({ chips }: { chips: string[] }) {
  const [width, setWidth] = useState(0);
  const still = useReducedMotion();
  const cw = width / 100;
  const height = width * 0.7;
  const cycle = Math.max(chips.length, 4) * 1.6;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ width: '100%', height }}
    >
      {width > 0 &&
        chips.slice(0, 12).map((label, i) => {
          const chip = CHIPS[i % CHIPS.length]!;
          return (
            <Animated.View
              key={`${label}-${i}`}
              style={[
                {
                  position: 'absolute',
                  zIndex: 10,
                  [chip.side]: chip.x * cw,
                  top: (chip.top / 100) * height,
                  maxWidth: 52 * cw,
                },
                still
                  ? null
                  : {
                      opacity: 0,
                      animationName: drift(chip.dx * cw, chip.dy * cw),
                      animationDuration: `${cycle}s`,
                      animationDelay: `${i * 1.6}s`,
                      animationTimingFunction: 'ease-in',
                      animationIterationCount: 'infinite',
                      animationFillMode: 'both',
                    },
              ]}
            >
              <View className="rounded-full border border-base-300 bg-base-200" style={{ paddingHorizontal: 3.4 * cw }}>
                <Text
                  numberOfLines={1}
                  className="font-sans"
                  style={{ fontSize: 3.4 * cw, lineHeight: 8.4 * cw }}
                >
                  {label}
                </Text>
              </View>
            </Animated.View>
          );
        })}

      {width > 0 && (
        <View
          className="absolute bottom-0 flex-row overflow-hidden border border-base-300 bg-base-100"
          style={{ left: '11%', width: '78%', height: '50%', borderRadius: 1.6 * cw }}
        >
          <View className="flex-1 border-r border-base-300" style={{ gap: 2.2 * cw, paddingHorizontal: 4.5 * cw, paddingVertical: 5 * cw }}>
            {LEFT_LINES.map((line, i) => (
              <View key={i} className="rounded-full bg-base-300" style={{ height: 1.3 * cw, width: `${line}%` }} />
            ))}
          </View>
          <View className="flex-1" style={{ gap: 2.2 * cw, paddingHorizontal: 4.5 * cw, paddingVertical: 5 * cw }}>
            {RIGHT_LINES.map((line, i) => (
              <Animated.View
                key={i}
                style={[
                  { height: 1.3 * cw, width: `${line}%`, transformOrigin: 'left' },
                  still
                    ? null
                    : {
                        animationName: grow,
                        animationDuration: '8s',
                        animationDelay: `${i * 0.8}s`,
                        animationTimingFunction: 'ease-out',
                        animationIterationCount: 'infinite',
                        animationFillMode: 'both',
                      },
                ]}
              >
                <View className="h-full w-full rounded-full bg-base-300" />
              </Animated.View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
