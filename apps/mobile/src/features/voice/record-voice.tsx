import { useBookChapters, useSaveVoiceSample } from '@storvify/api-client';
import {
  clock,
  MIN_VOICE_SAMPLE_SECONDS,
  VOICE_CONSENT_VERSION,
  voicePassage,
  type VoiceSampleIssue,
} from '@storvify/shared';
import { useEffect, useRef } from 'react';
import { BackHandler, Linking, Pressable, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { MainSlot } from '../interview/slots';
import { usePlayerTime } from '../player';
import { audioBody, levelTransition, useRecorder, type Recording } from '../recording';
import { useClip } from './use-clip';
import { useVoiceCheck } from './use-voice-check';
import { usePageGutter } from '../../lib/tablet';

/** Hvorfor brugeren læser op: prøven fra interviewet dur ikke, eller den skal laves om. */
export type RecordReason = { issue?: VoiceSampleIssue; redo?: boolean };

/**
 * Den guidede optagelse af stemmeprøven (Record i webbens own-voice.tsx):
 * brugeren læser et stykke af sin egen bog op. Den vises kun, når samtykket
 * til stemmen er givet. Her fylder den skærmen, så knappen og tiden står fast
 * i bunden, mens man ruller og læser. Optagelsen ligger kun i appens cache og
 * slettes, når den er gemt, valgt fra, eller skærmen lukkes.
 */
export function RecordVoice({
  bookId,
  reason,
  onBack,
  onSaved,
}: {
  bookId: string;
  reason: RecordReason;
  onBack: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  const chapters = useBookChapters(bookId);
  const recorder = useRecorder();
  const save = useSaveVoiceSample(bookId);
  const { recording } = recorder;
  const check = useVoiceCheck(recorder.level, recording);
  const active = recorder.state === 'recording' || recorder.state === 'paused';

  // Lukkes skærmen, slettes optagelsen. Er den ved at blive sendt, venter det,
  // til api'en har svaret, for filen læses undervejs.
  const sending = useRef<Promise<unknown> | null>(null);
  const reset = useRef(recorder.reset);
  useEffect(() => {
    reset.current = recorder.reset;
  });
  useEffect(
    () => () => {
      void Promise.resolve(sending.current).finally(() => reset.current());
    },
    [],
  );

  // Androids tilbageknap går tilbage til smagsprøven, men ikke midt i oplæsningen.
  const busy = active || save.isPending;
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onBack();
      return true;
    });
    return () => subscription.remove();
  }, [busy, onBack]);

  const tooShort = recording !== null && recording.durationMs < MIN_VOICE_SAMPLE_SECONDS * 1000;
  const status = tooShort
    ? t('voice.tooShort', { seconds: MIN_VOICE_SAMPLE_SECONDS })
    : check === undefined
      ? t('voice.checking')
      : check
        ? t(`voice.check.${check}`)
        : t('voice.recorded');

  function submit() {
    if (!recording) return;
    sending.current = save
      .mutateAsync({
        input: { consentVersion: VOICE_CONSENT_VERSION, durationMs: Math.round(recording.durationMs) },
        audio: audioBody(recording),
      })
      .then(onSaved, () => undefined) // Fejlen vises fra save.isError.
      .finally(() => {
        sending.current = null;
      });
  }

  function again() {
    save.reset();
    recorder.reset();
  }

  if (chapters.isPending) return <Loading />;
  const denied = recorder.error === 'denied';
  const error = save.isError
    ? t('voice.saveError')
    : recorder.error
      ? t(denied ? 'mobile.voice.micDenied' : 'mobile.voice.micFailed')
      : null;

  return (
    <View className="flex-1 bg-base-100">
      <View style={{ paddingTop: insets.top }} className="px-2 pb-1">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onBack}
          className={`min-h-12 flex-row items-center gap-1 self-start rounded-field pl-2 pr-4 active:bg-base-200 ${busy ? 'opacity-40' : ''}`}
        >
          <Icon name="chevronLeft" size={24} />
          <Text className="font-sans-medium">{t('voice.back')}</Text>
        </Pressable>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-4 pb-8 pt-2" contentContainerStyle={gutter}>
        <Text variant="h1" accessibilityRole="header">
          {t('voice.recordTitle')}
        </Text>
        <Text muted>
          {t(reason.issue ? `voice.issue.${reason.issue}` : reason.redo ? 'voice.redoWhy' : 'voice.recordWhy')}{' '}
          {t('voice.recordLead', { seconds: MIN_VOICE_SAMPLE_SECONDS })}
        </Text>
        <View className="gap-4 rounded-box bg-base-200 p-5">
          {voicePassage(chapters.data?.chapters ?? []).map((text, i) => (
            <Text key={i} className="text-[20px] leading-[34px]">
              {text}
            </Text>
          ))}
        </View>
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(insets.bottom, 16), ...gutter }}
        className="gap-3 border-t border-base-300 bg-base-100 px-4 pt-4"
      >
        {error ? <Alert message={error} /> : null}
        {denied ? (
          <Button variant="soft" label={t('mobile.interview.openSettings')} onPress={() => void Linking.openSettings()} />
        ) : null}

        {recorder.state === 'idle' ? (
          <View className="flex-row justify-center">
            <MainSlot
              accent
              icon={(color) => <Icon name="mic" size={36} color={color} />}
              label={t('voice.record')}
              onPress={() => void recorder.start()}
            />
          </View>
        ) : null}

        {active ? (
          <>
            {recorder.notice ? <Alert message={t(`mobile.interview.${recorder.notice}`)} /> : null}
            <View className="flex-row items-center justify-center gap-3">
              <Level level={recorder.level} />
              <Text className="font-display text-[32px] leading-[40px]" style={{ fontVariant: ['tabular-nums'] }}>
                {clock(recorder.seconds)}
              </Text>
            </View>
            <Button icon="square" label={t('interview.stop')} onPress={() => recorder.stop()} className="min-h-14" />
          </>
        ) : null}

        {recorder.state === 'recorded' && recording ? (
          <>
            <Text accessibilityLiveRegion="polite" className="text-center font-sans-bold">
              {status}
            </Text>
            <Playback recording={recording} title={t('voice.recorded')} />
            <Button
              label={t('voice.save')}
              loading={save.isPending}
              disabled={tooShort || check !== null}
              onPress={submit}
              className="min-h-14"
            />
            <Button
              variant="soft"
              label={t('interview.redo')}
              disabled={save.isPending}
              onPress={again}
              className="min-h-14"
            />
          </>
        ) : null}
      </View>
    </View>
  );
}

// Niveauet i dBFS, der regnes som stilhed og som fuld stemme.
const QUIET_DB = -50;
const LOUD_DB = -10;

// En prik, der vokser med stemmen, så man kan se, at man bliver hørt.
function Level({ level }: { level: number | null }) {
  const loudness = level === null ? 0 : Math.min(1, Math.max(0, (level - QUIET_DB) / (LOUD_DB - QUIET_DB)));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="h-8 w-8 items-center justify-center"
    >
      <Animated.View
        style={[{ transform: [{ scale: 0.4 + 0.6 * loudness }] }, levelTransition('transform')]}
        className="h-8 w-8 rounded-full bg-accent"
      />
    </View>
  );
}

// Optagelsen høres igennem, før den gemmes.
function Playback({ recording, title }: { recording: Recording; title: string }) {
  const { t } = useI18n();
  const now = usePlayerTime(Math.round);
  const { uri, durationMs } = recording;
  const clip = useClip({
    id: `voice-sample:${recording.id}`,
    title,
    artist: title,
    load: async () => ({ url: uri, durationMs }),
  });

  return (
    <View className="flex-row items-center justify-center gap-4">
      <Button
        variant="soft"
        icon={clip.playing ? 'pause' : 'play'}
        label={t(clip.playing ? 'sample.pause' : 'sample.play')}
        onPress={clip.press}
      />
      <Text style={{ fontVariant: ['tabular-nums'] }}>
        {`${clock(clip.mine ? now : 0)} / ${clock(durationMs / 1000)}`}
      </Text>
    </View>
  );
}
