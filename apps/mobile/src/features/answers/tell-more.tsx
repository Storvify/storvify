import { useSaveAudioAnswer } from '@storvify/api-client';
import { askInput, askLabel, type Ask } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { RecordingCard } from '../interview/recording-card';
import { SavingAnswer } from '../interview/parts';
import { MainSlot } from '../interview/slots';
import { audioBody, useAnswerParts, useRecorder, type DraftKey, type Recording } from '../recording';

/**
 * Bunden på emnet, mens man fortæller mere (webbens TellMoreComposer):
 * spørgsmålet og optagelsen, så man bliver hos sin tekst. Optagelsen starter
 * med det samme, og svaret gemmes, når man er færdig. Lyden ligger som kladde
 * på enheden undervejs; en kladde, der bliver liggende, hentes ind i interviewet.
 */
export function TellMore({
  id,
  draftKey,
  title,
  question,
  onClose,
}: {
  id: string;
  draftKey: DraftKey;
  // Emnets titel, vist når der ikke er et spørgsmål.
  title: string;
  question: Ask | null;
  // Kaldes også, når svaret er gemt.
  onClose: () => void;
}) {
  const { t } = useI18n();
  const recorder = useRecorder();
  const saveAudio = useSaveAudioAnswer(id);
  // Delene af en lang optagelse gemmes, mens man taler videre.
  const parts = useAnswerParts(id, draftKey.userId, draftKey.bookId);
  const { state } = recorder;
  const busy = state !== 'idle' || saveAudio.isPending;
  const input = { topicKey: draftKey.topicKey, ...askInput(question) };
  const start = () => recorder.start(draftKey, { onPart: (part) => void parts.add(draftKey, part, input) });

  // Kun én gang. Mens mikrofonen gøres klar, vises knappen ikke, så den ikke
  // blinker, før optagelsen står der. Fejler det, kommer den frem.
  const started = useRef(false);
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start().finally(() => setStarting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(recording: Recording) {
    saveAudio.mutateAsync({ input: { ...input, durationMs: recording.durationMs }, audio: audioBody(recording) }).then(
      () => {
        recorder.reset();
        onClose();
      },
      () => undefined, // Fejlen vises fra saveAudio.isError.
    );
  }
  function redo() {
    recorder.reset();
    saveAudio.reset();
  }

  return (
    <View className="gap-4">
      <View className="flex-row items-start gap-3">
        <View className="min-w-0 flex-1">
          <Text variant="label" muted>
            {question ? askLabel(question, t) : t('answers.tellMore')}
          </Text>
          <Text numberOfLines={3} className="mt-1 font-sans-bold">
            {question?.text || title}
          </Text>
        </View>
        {!busy ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('answers.moreClose')}
            onPress={onClose}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full bg-base-100 active:bg-base-300"
          >
            <Icon name="close" size={20} />
          </Pressable>
        ) : null}
      </View>

      {recorder.notice ? <Alert message={t(`mobile.interview.${recorder.notice}`)} /> : null}
      {saveAudio.isError ? (
        <Alert message={t('interview.saveError')} />
      ) : recorder.error ? (
        <Alert message={t(recorder.error === 'denied' ? 'mobile.interview.micDenied' : 'interview.micFailed')} />
      ) : null}
      {recorder.error === 'denied' ? (
        <Button
          variant="soft"
          label={t('mobile.interview.openSettings')}
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
      {parts.failed ? (
        <View className="gap-2">
          <Alert message={t('interview.draftPartError')} />
          <Button variant="soft" label={t('interview.retry')} onPress={parts.retry} />
        </View>
      ) : null}

      {state === 'idle' && !starting ? (
        <View className="flex-row">
          <MainSlot
            accent
            icon={(color) => <Icon name="mic" size={36} color={color} />}
            label={t('interview.record')}
            onPress={() => void start()}
          />
        </View>
      ) : null}

      {state === 'recording' || state === 'paused' ? (
        <RecordingCard
          level={recorder.level}
          seconds={recorder.seconds}
          paused={state === 'paused'}
          onPause={recorder.pause}
          onResume={recorder.resume}
          onRestart={recorder.discard}
          onFinish={() => recorder.stop(save)}
        />
      ) : null}

      {/* Lyden gemmes af sig selv efter "Færdig". Fejler det, kan man prøve igen eller optage forfra. */}
      {state === 'recorded' ? (
        saveAudio.isPending ? (
          <SavingAnswer />
        ) : (
          <View accessibilityLiveRegion="polite" className="gap-2">
            <Button label={t('answers.saveMore')} onPress={() => recorder.recording && save(recorder.recording)} />
            <Button variant="ghost" label={t('interview.redo')} onPress={redo} />
          </View>
        )
      ) : null}
    </View>
  );
}
