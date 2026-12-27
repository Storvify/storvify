import { clock } from '@storvify/shared';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { levelTransition } from '../recording';
import { MainSlot, SideSlot, Slots } from './slots';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet og højest i midten.
const BARS = 25;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.12;
// Niveauet i dBFS, der regnes som stilhed og som fuld stemme.
const QUIET_DB = -55;
const LOUD_DB = -10;

/**
 * Interviewets optagelse (webbens components/recording/recording-card.tsx):
 * et kort med tiden og en mint bølge, der følger stemmens niveau, og under
 * det bundens tre pladser: start forfra, pause eller fortsæt, og færdig. Før
 * emnets minimum er "Færdig" dæmpet med en ring, der fyldes, og et tryk viser
 * et tip. Krydset lukker optageren, og optagelsen venter på pause.
 */
export function RecordingCard({
  level,
  seconds,
  paused,
  pausedLabel,
  onPause,
  onResume,
  onRestart,
  onFinish,
  progress,
  minutesLeft,
  onClose,
}: {
  // Lydniveauet i dBFS, eller null, når der ikke optages.
  level: number | null;
  seconds: number;
  paused: boolean;
  pausedLabel?: string;
  onPause: () => void;
  onResume?: () => void;
  onRestart: () => void;
  onFinish: () => void;
  // Hvor langt emnet er mod sit minimum (0-1), når det har et.
  progress?: number;
  minutesLeft?: number;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const short = progress !== undefined && progress < 1;
  const locked = short && onResume !== undefined;
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 3000);
    return () => clearTimeout(timer);
  }, [hint]);

  const loudness =
    paused || level === null ? 0 : Math.min(1, Math.max(0, (level - QUIET_DB) / (LOUD_DB - QUIET_DB)));

  // Start forfra sletter optagelsen, så der spørges først. Optagelsen holder pause imens.
  function restart() {
    if (!paused) onPause();
    Alert.alert(t('interview.restartConfirm'), t('interview.restartText'), [
      { text: t('interview.restartKeep'), style: 'cancel' },
      { text: t('interview.restartDelete'), style: 'destructive', onPress: onRestart },
    ]);
  }

  return (
    <View className="w-full items-center gap-3">
      <View className="w-full items-center gap-5 rounded-box border border-base-300 bg-base-100 px-6 py-6">
        {onClose && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('interview.closeRecorder')}
            onPress={onClose}
            hitSlop={8}
            className="absolute right-3 top-3 h-9 w-9 items-center justify-center rounded-full active:bg-base-200"
          >
            <Icon name="close" size={20} />
          </Pressable>
        )}
        <View accessibilityLiveRegion="polite" className="items-center gap-1.5">
          <View className="flex-row items-center gap-2">
            {paused ? <Icon name="pause" size={14} /> : <View className="h-2.5 w-2.5 rounded-full bg-accent" />}
            <Text variant="label" muted>
              {paused ? (pausedLabel ?? t('interview.paused')) : t('interview.recording')}
            </Text>
          </View>
          <Text className="font-display text-[44px] leading-[48px]" style={{ fontVariant: ['tabular-nums'] }}>
            {clock(seconds)}
          </Text>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={`h-[72px] w-full flex-row items-center justify-center gap-1 ${paused ? 'opacity-40' : ''}`}
        >
          {Array.from({ length: BARS }, (_, i) => {
            const distance = Math.abs(i - (BARS - 1) / 2) / ((BARS - 1) / 2);
            const rest = REST + 0.35 * Math.cos((distance * Math.PI) / 2);
            const height = Math.max(rest * 0.6, REST + (1 - REST) * loudness * (1 - distance * 0.55));
            return (
              <Animated.View
                key={i}
                style={[{ height: `${Math.min(1, height) * 100}%` }, levelTransition('height')]}
                className="w-1.5 rounded-full bg-accent"
              />
            );
          })}
        </View>
      </View>

      {hint && (
        <View className="self-end rounded-box bg-neutral px-3 py-1.5">
          <Text variant="bodySm" accessibilityLiveRegion="polite" className="font-sans-medium text-neutral-content">
            {t('interview.notEnough')}
          </Text>
        </View>
      )}
      <Slots>
        <SideSlot icon={<Icon name="retry" size={20} />} label={t('interview.restart')} onPress={restart} />
        {paused ? (
          <MainSlot
            icon={(color) => <Icon name="play" size={36} color={color} />}
            label={t('interview.resume')}
            onPress={onResume}
          />
        ) : (
          <MainSlot
            icon={(color) => <Icon name="pause" size={36} color={color} />}
            label={t('interview.pause')}
            onPress={onPause}
          />
        )}
        <SideSlot
          progress={short ? progress : undefined}
          muted={locked}
          icon={
            locked && minutesLeft !== undefined ? (
              <Text className="font-sans-bold text-[12px] leading-[14px]">
                {t('recorder.minutesLeft', { minutes: minutesLeft })}
              </Text>
            ) : (
              <Icon name="check" size={20} />
            )
          }
          label={t('interview.finishShort')}
          onPress={locked ? () => setHint(true) : onFinish}
        />
      </Slots>
    </View>
  );
}
