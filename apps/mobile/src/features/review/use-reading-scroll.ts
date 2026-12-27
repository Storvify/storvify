import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import {
  Animated,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

// Toppen må først gemme sig, når man er rullet så langt ned, og små ryk med
// fingeren får den ikke til at blinke. Samme tal som på web.
const HIDE_AFTER = 160;
const MIN_MOVE = 8;
// Så tæt på bunden tæller som at have læst kapitlet til ende.
const END_SLACK = 24;
// Så tæt på bunden er pilen, der viser, at der er mere, væk.
const NEAR_END = 200;
// Luften om det, der rulles frem.
const MARGIN = 16;

/**
 * Rulningen i et kapitel: toppen glider væk, når man ruller ned, og kommer
 * igen, når man ruller op, læselinjen følger, hvor langt man er, og
 * reachedEnd bliver sand, når man har været i bunden.
 */
export function useReadingScroll(headerHeight: number) {
  const still = useReducedMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const [progress] = useState(() => new Animated.Value(0));
  // 0: toppen står fremme. 1: den er gledet væk.
  const [hidden] = useState(() => new Animated.Value(0));
  const [reachedEnd, setReachedEnd] = useState(false);
  const [nearEnd, setNearEnd] = useState(false);
  const at = useRef({ y: 0, turn: 0, hidden: false, view: 0, total: 0 });

  function setHidden(next: boolean) {
    if (at.current.hidden === next) return;
    at.current.hidden = next;
    Animated.timing(hidden, { toValue: next ? 1 : 0, duration: still ? 0 : 300, useNativeDriver: true }).start();
  }

  function measure() {
    const { y, view, total } = at.current;
    if (view === 0 || total === 0) return;
    const room = total - view;
    progress.setValue(room > 0 ? Math.min(1, Math.max(0, y / room)) : 1);
    if (y >= room - END_SLACK) setReachedEnd(true);
    setNearEnd(y >= room - NEAR_END);
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = contentOffset.y;
    Object.assign(at.current, { y, view: layoutMeasurement.height, total: contentSize.height });
    measure();
    if (Math.abs(y - at.current.turn) < MIN_MOVE) return;
    // I bunden fjedrer iOS tilbage; det er ikke at rulle op.
    const bouncing = y > contentSize.height - layoutMeasurement.height;
    if (!bouncing) setHidden(y > at.current.turn && y > HIDE_AFTER);
    at.current.turn = y;
  }

  /** Ruller en del af teksten frem: nearest kun, hvis den er uden for skærmen. */
  function reveal(target: RefObject<ComponentRef<typeof View> | null>, where: 'start' | 'center' | 'nearest') {
    if (!target.current || !content.current) return;
    target.current.measureLayout(content.current, (_x, top, _width, height) => {
      const { y, view } = at.current;
      const start = top - headerHeight - MARGIN;
      const end = top + height - view + MARGIN;
      let to = start;
      if (where === 'center') to = Math.min(start, top + height / 2 - view / 2);
      // Er den højere end skærmen, vises toppen af den.
      if (where === 'nearest') to = y > start ? start : y < end ? Math.min(end, start) : y;
      scroll.current?.scrollTo({ y: Math.max(0, to), animated: !still });
    });
  }

  return {
    scroll,
    content,
    progress,
    hidden,
    reachedEnd,
    nearEnd,
    reveal,
    onScroll,
    onLayout: (event: LayoutChangeEvent) => {
      at.current.view = event.nativeEvent.layout.height;
      measure();
    },
    onContentSizeChange: (_width: number, height: number) => {
      at.current.total = height;
      measure();
    },
  };
}
