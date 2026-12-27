import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Icon } from '../../components/icons';
import { ClockText } from '../../components/ui/clock-text';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { levelTransition } from '../recording';
import { MainSlot, SideSlot, Slots } from './slots';

// Ulige antal, så der er én søjle i midten. Bølgen er højest i midten og spids udad.
const BARS = 29;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.08;
// Gør søjlerne let ujævne, så det ligner en lydbølge og ikke en glat bue.
const JAG = [0.8, 1, 0.75, 0.95, 0.85, 1, 0.7, 0.9];
// Niveauet i dBFS, der regnes som stilhed og som fuld stemme.
const QUIET_DB = -55;
const LOUD_DB = -10;
// Pulsen bag prikken ved "Optager": går lidt ud og toner væk. Prikken står fast.
const PULSE = {
  '0%': { opacity: 0.5, transform: [{ scale: 1 }] },
  '70%': { opacity: 0, transform: [{ scale: 1.8 }] },
  '100%': { opacity: 0, transform: [{ scale: 1.8 }] },
};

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
  const still = useReducedMotion();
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
            {paused ? (
              <Icon name="pause" size={14} />
            ) : (
              <View className="h-2.5 w-2.5">
                {!still && (
                  <Animated.View
                    style={{
                      animationName: PULSE,
                      animationDuration: 2000,
                      animationTimingFunction: 'ease-out',
                      animationIterationCount: 'infinite',
                    }}
                    className="absolute h-2.5 w-2.5 rounded-full bg-accent"
                  />
                )}
                <View className="h-2.5 w-2.5 rounded-full bg-accent" />
              </View>
            )}
            <Text variant="label" muted>
              {paused ? (pausedLabel ?? t('interview.paused')) : t('interview.recording')}
            </Text>
          </View>
          <ClockText seconds={seconds} size={44} line={48} />
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={`h-[72px] w-full flex-row items-center justify-center gap-1 ${paused ? 'opacity-40' : ''}`}
        >
          {Array.from({ length: BARS }, (_, i) => {
            const distance = Math.abs(i - (BARS - 1) / 2) / ((BARS - 1) / 2);
            const shape = 0.15 + 0.85 * Math.cos((distance * Math.PI) / 2);
            const jag = JAG[i % JAG.length]!;
            const height = REST + shape * jag * Math.max(0.2, (1 - REST) * loudness);
            return (
              <Animated.View
                key={i}
                style={[{ height: `${height * 100}%` }, levelTransition('height')]}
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
