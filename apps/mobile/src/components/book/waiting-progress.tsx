import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { Icon } from '../icons';
import { ProgressBar } from '../ui/progress-bar';
import { Text } from '../ui/text';
import { NowDot } from './motion';
import { useTheme } from '../../lib/theme';

type WaitingStep = {
  label: string;
  // Fra hvilken procent trinnet er det aktuelle, når trinnet ikke kendes.
  from: number;
};

/**
 * Mens AI'en arbejder, som WaitingProgress i apps/app: en linje viser, hvor
 * langt vi cirka er, og trinnene under den, hvad vi er i gang med. Ét AI-kald
 * kan ikke måles undervejs, så linjen følger den typiske varighed fra
 * startedAt og standser lige før mål, til skærmen selv skifter.
 */
export function WaitingProgress({
  steps,
  startedAt,
  expectedSeconds,
  current: known,
}: {
  steps: WaitingStep[];
  startedAt: string | null;
  expectedSeconds: number;
  current?: number;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { percent, left } = useEstimate(startedAt, expectedSeconds);
  const current = known ?? steps.reduce((found, step, i) => (percent >= step.from ? i : found), 0);

  return (
    <View>
      <ProgressBar percent={percent} accessibilityLabel={t('wait.progress')} />
      <Text variant="bodySm" muted className="mt-1.5">
        {left > 60
          ? t('wait.leftMinutes', { n: Math.ceil(left / 60) })
          : left > 0
            ? t('wait.leftSoon')
            : t('wait.leftAlmost')}
      </Text>
      <View className="mt-3 gap-2">
        {steps.map((step, i) => (
          <View key={step.label} className="flex-row items-center gap-3">
            {i < current ? (
              <View className="h-5 w-5 items-center justify-center rounded-full bg-primary">
                <Icon name="check" size={12} color={colors.primaryContent} />
              </View>
            ) : i === current ? (
              <View className="h-5 w-5 items-center justify-center rounded-full border-2 border-primary">
                <NowDot size={6} />
              </View>
            ) : (
              <View className="h-5 w-5 rounded-full border-2 border-base-300" />
            )}
            <Text
              variant="bodySm"
              muted={i > current}
              className={i === current ? 'font-sans-bold' : ''}
              accessibilityLiveRegion={i === current ? 'polite' : 'none'}
            >
              {step.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// Lineært op til 90 % over den typiske varighed, derefter langsomt mod 98 %,
// så linjen aldrig står helt stille og aldrig når mål, før skærmen skifter.
// left er de sekunder, der typisk er tilbage (0, når tiden er gået).
function useEstimate(startedAt: string | null, expectedSeconds: number): { percent: number; left: number } {
  const [start] = useState(() => (startedAt ? Date.parse(startedAt) : Date.now()));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.max(0, (now - start) / 1000);
  const percent =
    elapsed < expectedSeconds
      ? (90 * elapsed) / expectedSeconds
      : 90 + 8 * (1 - Math.exp(-(elapsed - expectedSeconds) / expectedSeconds));
  return { percent: Math.round(percent), left: Math.max(0, expectedSeconds - elapsed) };
}
