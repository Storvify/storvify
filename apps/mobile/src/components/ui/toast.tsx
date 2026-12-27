import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useId, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Icon } from '../icons';
import { Text } from './text';

const SHOWN_MS = 10_000;

type Toast = { id: string; message: string; onClose: () => void };

const ToastContext = createContext<{ show: (toast: Toast) => void; hide: (id: string) => void } | null>(null);

/**
 * Fejlen fra en handling, der ikke lykkedes, som en toast øverst på skærmen.
 * Skrives, hvor fejlen opstår, men fylder intet dér. Den lukkes med krydset,
 * efter 10 sekunder, eller når fejlen er væk. Mangler indholdet, eller hører
 * der en knap til fejlen, bruges Alert på siden i stedet.
 */
export function ErrorToast({ message, onClose }: { message: string; onClose?: () => void }) {
  const id = useId();
  const host = useContext(ToastContext);
  if (!host) throw new Error('ErrorToast skal stå i en ToastHost');
  const { show, hide } = host;
  const closed = useEffectEvent(() => onClose?.());
  useEffect(() => {
    show({ id, message, onClose: () => closed() });
    return () => hide(id);
  }, [id, message, show, hide]);
  // Fejlen hører til skærmen og følger ikke med til den næste.
  useFocusEffect(useCallback(() => () => hide(id), [id, hide]));
  return null;
}

/** Viser toasts oven på children. Hver Modal skal have sin egen, for den ligger over resten af appen. */
export function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const host = useMemo(
    () => ({
      show: setToast,
      hide: (id: string) => setToast((current) => (current?.id === id ? null : current)),
    }),
    [],
  );
  return (
    <ToastContext.Provider value={host}>
      {children}
      {toast ? (
        <ToastCard
          key={`${toast.id}${toast.message}`}
          message={toast.message}
          onClose={() => {
            host.hide(toast.id);
            toast.onClose();
          }}
        />
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastCard({ message, onClose }: { message: string; onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(still ? 1 : 0));

  const close = useEffectEvent(onClose);
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    const timer = setTimeout(() => close(), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  // Android læser den op af sig selv (accessibilityLiveRegion).
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View pointerEvents="box-none" style={{ top: insets.top + 8 }} className="absolute inset-x-0 items-center px-4">
      <Animated.View
        style={{
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        }}
        className="w-full max-w-[480px]"
      >
        <View className="flex-row items-center gap-2 rounded-box bg-error py-2 pl-5 pr-2">
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            className="flex-1 py-2 font-sans-medium text-[16px] leading-[23px] text-error-content"
          >
            {message}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('interview.toldClose')}
            onPress={onClose}
            className="h-12 w-12 items-center justify-center rounded-full active:opacity-60"
          >
            <Icon name="close" size={20} color={colors.errorContent} />
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}
