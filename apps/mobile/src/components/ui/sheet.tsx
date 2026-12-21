import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Modal, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../icons';
import { useI18n } from '../../i18n/i18n';

// Arket står stille, til fingeren er flyttet så langt nedad (docs/STYLEGUIDE.md, "Ark og modaler").
const SLOP = 16;
// Kun et langt træk lukker: mindst så langt og mindst en fjerdedel af arket.
const MIN_CLOSE = 120;

/**
 * Et bundark: åbner ved at glide op, når det vises, og lukker
 * ved at glide ned, før onClose kaldes. Det lukkes med krydset, telefonens
 * tilbage, et tryk uden for arket eller et langt træk i håndtaget og
 * toppen (header). Indholdet får close, så et valg kan lukke arket.
 */
export function Sheet({
  onClose,
  header,
  children,
  full = false,
  outsideCloses = true,
}: {
  onClose: () => void;
  // Toppen, man også kan trække i, fx titlen. Krydset står til højre for den.
  header?: ReactNode;
  children: (close: () => void) => ReactNode;
  // Fast højde (90 % af skærmen), så en liste har plads.
  full?: boolean;
  // Fra, hvor et tryk ved siden af ikke må lukke, fx velkomsten i onboardingen.
  outsideCloses?: boolean;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height: screen } = useWindowDimensions();
  const [y] = useState(() => new Animated.Value(screen));
  const [height, setHeight] = useState(screen);

  const close = useCallback(() => {
    Animated.timing(y, { toValue: height, duration: 220, useNativeDriver: true }).start(() => onClose());
  }, [y, height, onClose]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > SLOP && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy - SLOP)),
        onPanResponderRelease: (_, g) => {
          if (g.dy >= Math.max(MIN_CLOSE, height / 4)) close();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [y, height, close],
  );

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 260, useNativeDriver: true }).start();
  }, [y]);

  const backdrop = y.interpolate({ inputRange: [0, screen], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <Animated.View style={{ opacity: backdrop }} className="absolute inset-0 bg-overlay">
        {outsideCloses ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('interview.toldClose')} onPress={close} className="flex-1" />
        ) : null}
      </Animated.View>
      <View pointerEvents="box-none" className="flex-1 justify-end">
        <Animated.View
          onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
          style={{
            transform: [{ translateY: y }],
            paddingBottom: insets.bottom,
            maxHeight: screen - insets.top - 12,
            height: full ? Math.min(screen * 0.9, screen - insets.top - 12) : undefined,
          }}
          className="rounded-t-box bg-base-100"
          accessibilityViewIsModal
        >
          <View {...pan.panHandlers}>
            <View className="items-center pb-1 pt-3">
              <View className="h-1.5 w-10 rounded-full bg-base-300" />
            </View>
            <View className="flex-row items-start gap-3 px-6 pt-3">
              <View className="min-w-0 flex-1">{header}</View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('interview.toldClose')}
                onPress={close}
                hitSlop={8}
                className="-mr-2 h-10 w-10 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
              >
                <Icon name="close" size={20} />
              </Pressable>
            </View>
          </View>
          {children(close)}
        </Animated.View>
      </View>
    </Modal>
  );
}
