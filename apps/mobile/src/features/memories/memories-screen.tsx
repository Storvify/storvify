import {
  useBookGaps,
  useSaveAudioAnswer,
  useStartFacts,
  useStartGaps,
  useUpdateGap,
} from '@storvify/api-client';
import { bookPath, type BookMemories, type GapQuestion } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { ProgressBar } from '../../components/ui/progress-bar';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { SavingAnswer } from '../interview/parts';
import { RecordingCard } from '../interview/recording-card';
import { MainSlot, SideSlot, Slots } from '../interview/slots';
import { audioBody, loadDraft, useAnswerParts, useRecorder, type Recording } from '../recording';
import { Gaps, Idea, MemoryList } from './parts';
import { WriteMemory } from './write-memory';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';
import { usePageGutter } from '../../lib/tablet';

/**
 * Fortæl frit (webbens pages/book/memories.tsx, docs/STORY_FLOW.md): ingen
 * emner, kun minder. Øverst hvor meget der er fortalt mod minimum, så en idé
 * eller spørgsmålene fra "Luk hullerne" og minderne, og nederst samme bund som
 * i interviewet med mikrofonen i midten. Et minde gemmes som et svar uden emne.
 */
export function MemoriesScreen({
  id,
  bookId,
  userId,
  data,
}: {
  // id er bogen i adressen; kladderne gemmes under uuid'en (bookId).
  id: string;
  bookId: string;
  userId: string;
  data: BookMemories;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(512);
  // Uden emner ligger kladden, den skrevne og den optagede, under ét fast navn.
  const draftKey = { userId, bookId, topicKey: 'memories' };
  const recorder = useRecorder();
  const recording = recorder.state;
  const saveAudio = useSaveAudioAnswer(id);
  // Delene af en lang optagelse gemmes som minder, mens man taler videre.
  const parts = useAnswerParts(id, userId, bookId);
  const [writing, setWriting] = useState(false);
  // Optagelsen er en kladde fra et tidligere besøg.
  const [restored, setRestored] = useState(false);

  const enough = data.minutes >= data.minimumMinutes;

  // Luk hullerne: når der er fortalt nok, søges spørgsmålene én gang af sig
  // selv. Api'en afviser, mens et minde skrives ned, og så prøves der igen,
  // næste gang minderne ændrer sig.
  const gaps = useBookGaps(id);
  const { mutate: startGaps } = useStartGaps(id);
  const updateGap = useUpdateGap(id);
  const gapsStatus = gaps.data?.status;
  useEffect(() => {
    if (enough && gapsStatus === null) startGaps();
  }, [enough, gapsStatus, data.minutes, startGaps]);
  const open = (gaps.data?.questions ?? []).filter((question) => question.status === 'open');
  // Spørgsmålet, det næste minde svarer på.
  const [asked, setAsked] = useState<GapQuestion | null>(null);

  // Ligger der en optagelse fra sidst, hentes den ind.
  useEffect(() => {
    let active = true;
    const key = { userId, bookId, topicKey: 'memories' };
    void loadDraft(key).then((saved) => {
      if (!active || !saved) return;
      recorder.restore(saved, key);
      setRestored(true);
    });
    return () => {
      active = false;
    };
    // restore ser selv på optagerens tilstand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, bookId]);

  function startRecording(offsetSeconds = 0) {
    return recorder.start(draftKey, { offsetSeconds, onPart: (part) => void parts.add(draftKey, part, {}) });
  }
  // Fortsæt på en kladde: den gemte del bliver et minde, og optagelsen
  // fortsætter som et nyt, med tiden, hvor den slap.
  async function continueDraft() {
    const draft = recorder.recording;
    if (!draft || !(await startRecording(recorder.seconds))) return;
    setRestored(false);
    void parts.add(draftKey, draft, {});
  }
  function reset() {
    recorder.reset();
    saveAudio.reset();
    setRestored(false);
  }
  // Svaret på et spørgsmål er et almindeligt minde; spørgsmålet er så besvaret.
  function answered() {
    if (asked) updateGap.mutate({ questionId: asked.id, input: { status: 'answered' } });
    setAsked(null);
  }
  function saveRecording(done: Recording) {
    saveAudio.mutate(
      { input: { durationMs: done.durationMs }, audio: audioBody(done) },
      {
        onSuccess: () => {
          answered();
          reset();
        },
      },
    );
  }
  function save() {
    if (recorder.recording) saveRecording(recorder.recording);
  }
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  const draftWaiting = recording === 'recorded' && restored && !saveAudio.isPending;
  const denied = recorder.error === 'denied';

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base-100">
      <View style={{ paddingTop: insets.top }}>
        <View style={gutter} className="h-16 flex-row items-center px-4">
          <Pressable
            accessibilityRole="button"
            onPress={close}
            className="min-h-11 flex-row items-center gap-2 rounded-field bg-base-200 pl-3.5 pr-5 active:bg-base-300"
          >
            <Icon name="close" size={20} />
            <Text className="font-sans-medium text-[17px] leading-[23px]">{t('interview.close')}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="gap-6 px-4 pb-8 pt-4" contentContainerStyle={gutter} keyboardShouldPersistTaps="handled">
        <View className="gap-3">
          <Text variant="h1" accessibilityRole="header">
            {t('memories.title')}
          </Text>
          <Text muted>{t('memories.lead')}</Text>
        </View>

        {/* Bogen er sendt tilbage fra faktatrinnet; de markerede minder står i listen. */}
        {data.memories.some((memory) => memory.unclear) ? (
          <View accessibilityLiveRegion="polite" className="gap-1.5 rounded-box border border-base-300 bg-base-200 p-5">
            <Text accessibilityRole="header" className="font-sans-bold text-[20px] leading-[26px]">
              {t('unclear.title')}
            </Text>
            <Text muted>{t('memories.unclearLead')}</Text>
          </View>
        ) : null}

        <Told id={id} data={data} enough={enough} />

        {enough && gapsStatus === 'finding' ? <FindingGaps /> : null}
        {enough && open.length > 0 ? (
          <Gaps
            questions={open}
            asked={asked}
            busy={updateGap.isPending}
            onAsk={setAsked}
            onSkip={(question) => {
              if (asked?.id === question.id) setAsked(null);
              updateGap.mutate({ questionId: question.id, input: { status: 'skipped' } });
            }}
          />
        ) : null}
        {/* Spørgsmålene bygger på det, der er fortalt, så de går forud for en idé. */}
        {open.length === 0 ? <Idea told={data.memories.length} /> : null}

        {data.memories.length > 0 ? <MemoryList memories={data.memories} /> : null}
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(16, insets.bottom), ...gutter }}
        className="items-center gap-3 border-t border-base-300 bg-base-200 px-4 pt-4"
      >
        {recorder.notice ? <Alert message={t(`mobile.interview.${recorder.notice}`)} /> : null}
        {saveAudio.isError || recorder.error ? (
          <View className="w-full gap-2">
            <Alert
              message={t(
                saveAudio.isError ? 'memories.saveError' : denied ? 'mobile.interview.micDenied' : 'interview.micFailed',
              )}
            />
            {denied && !saveAudio.isError ? (
              <Button variant="soft" label={t('mobile.interview.openSettings')} onPress={() => void Linking.openSettings()} />
            ) : null}
          </View>
        ) : null}
        {parts.failed ? (
          <View className="w-full gap-2">
            <Alert message={t('interview.draftPartError')} />
            <Button variant="soft" label={t('interview.retry')} onPress={parts.retry} />
          </View>
        ) : null}

        {/* Spørgsmålet bliver stående, mens man taler, så man kan se, hvad man svarer på. */}
        {asked && recording !== 'recorded' && !writing ? (
          <Text className="text-center font-sans-medium">{asked.text}</Text>
        ) : null}

        {recording === 'recording' || recording === 'paused' ? (
          <RecordingCard
            level={recorder.level}
            seconds={recorder.seconds}
            paused={recording === 'paused'}
            onPause={recorder.pause}
            onResume={recorder.resume}
            onRestart={recorder.discard}
            onFinish={() => recorder.stop(saveRecording)}
          />
        ) : null}

        {recording === 'idle' && !writing ? (
          <Slots>
            <View className="flex-1" />
            <MainSlot
              accent
              icon={(color) => <Icon name="mic" size={36} color={color} />}
              label={t('interview.record')}
              onPress={() => void startRecording()}
            />
            <SideSlot
              icon={<Icon name="keyboard" size={20} />}
              label={t('interview.write')}
              accessibilityLabel={t('interview.writeInstead')}
              onPress={() => setWriting(true)}
            />
          </Slots>
        ) : null}

        {recording === 'idle' && writing ? (
          <WriteMemory
            id={id}
            draftKey={{ ...draftKey, question: 'memory' }}
            question={asked?.text}
            onSpeak={() => setWriting(false)}
            onSaved={() => {
              answered();
              setWriting(false);
            }}
          />
        ) : null}

        {draftWaiting ? (
          <RecordingCard
            level={null}
            seconds={recorder.seconds}
            paused
            pausedLabel={t('interview.draftShort')}
            onPause={() => undefined}
            onResume={() => void continueDraft()}
            onRestart={reset}
            onFinish={save}
          />
        ) : null}

        {/* Lyden gemmes af sig selv efter "Færdig". Fejler det, kan man prøve igen eller optage forfra. */}
        {recording === 'recorded' && !draftWaiting ? (
          <View accessibilityLiveRegion="polite" className="w-full">
            {saveAudio.isPending ? (
              <SavingAnswer />
            ) : (
              <View className="gap-2">
                <Button label={t('memories.save')} onPress={save} />
                <Button variant="ghost" label={t('interview.redo')} onPress={reset} />
              </View>
            )}
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

// Hvor meget der er fortalt mod minimum, og vejen videre, når det er nok.
function Told({ id, data, enough }: { id: string; data: BookMemories; enough: boolean }) {
  const { t } = useI18n();
  const start = useStartFacts(id);
  const minimum = data.minimumMinutes;
  const told = t('memories.minutes', { minutes: Math.floor(data.minutes), minimum });
  // mutateAsync, ikke onSuccess: bogen skifter trin, så skærmen kan være væk, før svaret når frem.
  function ready() {
    start.mutateAsync().then(
      () => router.replace(bookPath(id, 'story') as Href),
      () => undefined, // Fejlen vises fra start.isError.
    );
  }
  return (
    <View className="gap-3 rounded-box border border-base-300 bg-base-200 p-5">
      <Text className="font-sans-bold text-[20px] leading-[26px]">{told}</Text>
      <ProgressBar percent={Math.min(100, Math.round((100 * data.minutes) / minimum))} accessibilityLabel={told} />
      <Text variant="bodySm" muted>
        {t(enough ? 'memories.enough' : 'memories.notEnough', { minimum })}
      </Text>
      {enough ? (
        <View className="mt-1 gap-2">
          {start.isError ? <ErrorToast message={t('facts.startError')} /> : null}
          <Button label={t('facts.start')} loading={start.isPending} onPress={ready} className="min-h-14" />
        </View>
      ) : null}
    </View>
  );
}

function FindingGaps() {
  const { t } = useI18n();
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
      <Loader size={24} label={false} />
      <Text muted className="flex-1">
        {t('memories.gapsFinding')}
      </Text>
    </View>
  );
}
