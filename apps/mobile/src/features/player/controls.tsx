import Slider from '@react-native-community/slider';
import { clock, spokenClock } from '@storvify/shared';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useIsRecording } from './audio-mode';
import { cycleRate, nextChapter, previousChapter, seek, SKIP, skip, toggle } from './engine';
import { usePlayerTheme } from './player-theme';
import { usePlayer, usePlayerTime } from './use-player';
import { Loader } from '../../components/ui/loader';

// Afspillerens knapper og tidslinje. De står på bordeaux, så de skal ligge i en
// View med farverne fra usePlayerTheme.

export function PlayButton({ size }: { size: number }) {
  const { t } = useI18n();
  const { colors } = usePlayerTheme();
  const { playing, loading } = usePlayer();
  const recording = useIsRecording();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(playing ? 'player.pause' : 'player.play')}
      accessibilityState={{ busy: loading, disabled: recording }}
      disabled={recording}
      onPress={toggle}
      style={{ width: size, height: size }}
      className={`shrink-0 items-center justify-center rounded-full bg-primary-content active:opacity-85 ${recording ? 'opacity-40' : ''}`}
    >
      {loading && playing ? (
        <Loader size={24} label={false} />
      ) : (
        <Icon name={playing ? 'pause' : 'play'} size={size * 0.42} color={colors.primary} />
      )}
    </Pressable>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: (() => void) | null; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress ?? undefined}
      className={`h-[52px] w-[52px] items-center justify-center rounded-full active:bg-primary-content/10 ${onPress ? '' : 'opacity-40'}`}
    >
      {children}
    </Pressable>
  );
}

// Spol 15 sekunder: en rund pil med tallet i, vendt om for frem. Lucide har
// ikke ikoner med tal, og Tabler findes ikke til React Native her.
function SkipIcon({ forward = false }: { forward?: boolean }) {
  const { colors } = usePlayerTheme();
  return (
    <View className="h-9 w-9 items-center justify-center">
      <View style={forward ? { transform: [{ scaleX: -1 }] } : undefined}>
        <Icon name="retry" size={36} color={colors.primaryContent} />
      </View>
      {/* Tallet er en del af ikonet, så det følger ikke tekststørrelsen. */}
      <Text
        allowFontScaling={false}
        className="absolute font-sans-bold text-primary-content"
        style={{ fontSize: 11, lineHeight: 14 }}
      >
        {SKIP}
      </Text>
    </View>
  );
}

/** −15, forrige kapitel, afspil, næste kapitel, +15. compact: uden kapitelskift. */
export function Transport({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { colors } = usePlayerTheme();
  // Tegnes igen, når kapitlet skifter, så forrige og næste passer.
  usePlayer();
  return (
    <View className="flex-row items-center justify-between">
      <RoundButton label={t('player.back', { seconds: SKIP })} onPress={() => skip(-SKIP)}>
        <SkipIcon />
      </RoundButton>
      {compact ? null : (
        <RoundButton label={t('player.previous')} onPress={previousChapter()}>
          <Icon name="skipBack" size={28} color={colors.primaryContent} />
        </RoundButton>
      )}
      <PlayButton size={compact ? 64 : 76} />
      {compact ? null : (
        <RoundButton label={t('player.next')} onPress={nextChapter()}>
          <Icon name="skipForward" size={28} color={colors.primaryContent} />
        </RoundButton>
      )}
      <RoundButton label={t('player.forward', { seconds: SKIP })} onPress={() => skip(SKIP)}>
        <SkipIcon forward />
      </RoundButton>
    </View>
  );
}

/** En lille pille på bordeaux: hastigheden og "Kapitler". */
export function PlayerPill({
  label,
  accessibilityLabel,
  onPress,
  children,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      className="min-h-12 shrink-0 flex-row items-center gap-2 rounded-selector bg-primary-content/10 px-4 active:bg-primary-content/20"
    >
      {children}
      <Text className="font-sans-bold text-primary-content" style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function RateButton() {
  const { t, locale } = useI18n();
  const { rate } = usePlayer();
  const label = `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(rate)}×`;
  return <PlayerPill label={label} accessibilityLabel={t('player.speed', { rate: label })} onPress={cycleRate} />;
}

/** Tidslinjen. Mens den trækkes, viser den tiden under fingeren, og lyden flytter sig, når den slippes. */
export function Progress() {
  const { t } = useI18n();
  const { colors } = usePlayerTheme();
  const { duration } = usePlayer();
  const now = usePlayerTime(Math.round);
  const [dragged, setDragged] = useState<number | null>(null);
  const time = dragged ?? now;
  return (
    <View>
      <Slider
        accessibilityLabel={t('player.progress')}
        accessibilityValue={{
          text: t('player.progressValue', { elapsed: spokenClock(time, t), total: spokenClock(duration, t) }),
        }}
        minimumValue={0}
        maximumValue={duration || 1}
        // Skyderen læser 0 som "ikke sat" og bliver stående, når kapitlet skifter.
        value={Math.min(Math.max(now, 0.01), duration || 1)}
        onSlidingStart={setDragged}
        onValueChange={(value) => setDragged((current) => (current === null ? null : value))}
        onSlidingComplete={(value) => {
          seek(value);
          setDragged(null);
        }}
        tapToSeek
        minimumTrackTintColor={colors.secondary}
        maximumTrackTintColor="rgba(252, 246, 234, 0.3)"
        thumbTintColor={colors.primaryContent}
        style={{ height: 44 }}
      />
      <View className="flex-row justify-between" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="bodySm" className="text-primary-content/80" style={{ fontVariant: ['tabular-nums'] }}>
          {clock(time)}
        </Text>
        <Text variant="bodySm" className="text-primary-content/80" style={{ fontVariant: ['tabular-nums'] }}>
          {`-${clock(Math.max(0, duration - time))}`}
        </Text>
      </View>
    </View>
  );
}
