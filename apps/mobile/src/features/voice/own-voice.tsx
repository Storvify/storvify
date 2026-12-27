import { queryKeys, useBookVoice, useGiveVoiceConsent } from '@storvify/api-client';
import { VOICE_CONSENT_VERSION, type VoiceSampleIssue } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';

const POINTS = ['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const;

/**
 * Egen stemme på smagsprøven, når der ikke er en stemmeprøve endnu (webbens
 * components/book/own-voice.tsx). Et låst kort viser, at stemmen låses op med
 * samtykke; så klippes prøven ud af interviewet, eller brugeren læser et
 * stykke op (onRecord). Ja og nej har samme vægt: nej er bare at vælge Ida
 * eller Mads, og fluebenet er aldrig sat på forhånd. Samtykketeksten er et
 * udkast, som en jurist skal læse.
 */
export function OwnVoice({ bookId, onRecord }: { bookId: string; onRecord: (issue?: VoiceSampleIssue) => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const voice = useBookVoice(bookId);
  const consent = useGiveVoiceConsent(bookId);
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);
  const hasSample = voice.data?.sample != null;

  // Når prøven findes, kan smagsprøven laves med egen stemme.
  useEffect(() => {
    if (hasSample) void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(bookId) });
  }, [hasSample, bookId, queryClient]);

  if (voice.isPending) return <Loader size={24} />;
  if (!voice.data) return <Alert message={t('voice.error')} />;
  const data = voice.data;

  if (data.consented && data.sample) {
    return (
      <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
        <View className="h-9 w-9 items-center justify-center rounded-full bg-base-100">
          <Icon name="check" size={18} />
        </View>
        <Text className="flex-1">{t('voice.readyNote')}</Text>
      </View>
    );
  }

  if (data.extracting) {
    return (
      <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
        <Loader size={24} label={false} />
        <View className="flex-1 gap-0.5">
          <Text className="font-sans-bold">{t('voice.preparingTitle')}</Text>
          <Text variant="bodySm" muted>
            {t('voice.preparingLead')}
          </Text>
        </View>
      </View>
    );
  }

  // Lyden fra interviewet blev afvist i kvalitetstjekket, så brugeren læser op.
  // Nej er stadig at vælge Ida eller Mads.
  const { issue } = data;
  if (data.consented && issue) {
    return (
      <View className="gap-4">
        <Text>{t(`voice.issue.${issue}`)}</Text>
        <Button icon="mic" label={t('voice.recordTitle')} onPress={() => onRecord(issue)} />
        <Text variant="bodySm" muted>
          {t('voice.noThanks')}
        </Text>
      </View>
    );
  }

  // Også med samtykke: under interviewet ventes der på 2 minutters lyd, så her
  // klippes det, der er tilbage. Er der for lidt, læser brugeren op.
  function unlock() {
    consent.mutate(
      { consentVersion: VOICE_CONSENT_VERSION },
      { onSuccess: (next) => !next.extracting && !next.sample && onRecord(next.issue ?? undefined) },
    );
  }

  return (
    <View className="gap-5">
      {/* Et låst kort: stemmen findes først, når brugeren har sagt ja. */}
      <View className="flex-row items-center gap-4 rounded-box bg-base-100 p-4">
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="h-14 w-14 items-center justify-center rounded-full bg-primary"
        >
          <Icon name="mic" size={24} color={colors.primaryContent} />
          <View className="absolute -bottom-1 -right-1 h-6 w-6 items-center justify-center rounded-full border-2 border-base-100 bg-secondary">
            <Icon name="lock" size={12} color={colors.secondaryContent} />
          </View>
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="font-sans-bold">{t(data.consented ? 'voice.lockedConsented' : 'voice.lockedTitle')}</Text>
          <Text variant="bodySm" muted>
            {t(data.consented ? 'voice.lockedConsentedLead' : 'voice.lockedLead')}
          </Text>
        </View>
      </View>
      <View className="gap-3">
        {POINTS.map((key) => (
          <View key={key} className="flex-row gap-3">
            <View className="pt-1">
              <Icon name="check" size={20} />
            </View>
            <Text className="flex-1">{t(key)}</Text>
          </View>
        ))}
      </View>
      {data.consented ? null : (
        <View className="rounded-box border border-base-300 bg-base-100 p-4">
          <Checkbox checked={checked} onChange={setChecked}>
            <Text>{t('voice.consent')}</Text>
          </Checkbox>
        </View>
      )}
      {consent.isError ? <ErrorToast message={t('voice.error')} /> : null}
      <Button
        icon="mic"
        label={t(data.consented ? 'voice.prepare' : 'voice.unlock')}
        loading={consent.isPending}
        disabled={!data.consented && !checked}
        onPress={unlock}
        className="min-h-14"
      />
      {/* Nej er at vælge Ida eller Mads; det må ikke være sværere end ja. */}
      <Text variant="bodySm" muted>
        {t('voice.noThanks')}
      </Text>
    </View>
  );
}

/**
 * Smagsprøven med egen stemme er testen af klonen. Lyder den ikke som
 * brugeren, læser de en ny prøve op, og den laves om med den.
 */
export function RedoOwnVoice({ onRecord }: { onRecord: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onRecord}
      className="min-h-12 flex-row items-center gap-2.5 active:opacity-70"
    >
      <Icon name="mic" size={20} />
      <Text className="flex-1 font-sans-medium">{t('voice.redo')}</Text>
    </Pressable>
  );
}
