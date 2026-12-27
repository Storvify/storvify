import { useDictate, useSaveTextAnswer } from '@storvify/api-client';
import { askInput, type Ask } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { audioBody, useRecorder } from '../recording';
import { deleteTextDraft, loadTextDraft, saveTextDraft, type TextDraftKey } from './text-drafts';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';

/**
 * Bunden, når man skriver i stedet for at tale (webbens WriteCard): et felt,
 * en mikrofon, der dikterer tekst ind i feltet, og "Gem svar og fortsæt".
 * Krydset går tilbage til mikrofonen. Teksten ligger som kladde under
 * spørgsmålet, mens man skriver (text-drafts.ts).
 */
export function WriteCard({
  id,
  draftKey,
  current,
  canContinue,
  onSpeak,
  onDone,
}: {
  id: string;
  draftKey: TextDraftKey;
  // Spørgsmålet, svaret hører til.
  current: Ask;
  // Emnet har svar, så "Gem svar og fortsæt" kan bruges uden ny tekst.
  canContinue: boolean;
  // Tilbage til mikrofonen. Kladden bliver liggende.
  onSpeak: () => void;
  // saved: der blev gemt ny tekst.
  onDone: (saved: boolean) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const saveText = useSaveTextAnswer(id);
  const [text, setText] = useState('');
  const touched = useRef(false);
  // Hvor markøren står; uden et tryk i feltet kommer dikteret tekst til sidst.
  const caret = useRef<{ start: number; end: number } | null>(null);
  const [dictating, setDictating] = useState<'idle' | 'recording' | 'writing'>('idle');
  const busy = saveText.isPending || dictating !== 'idle';

  // Kladden hentes ind, medmindre man allerede er begyndt at skrive.
  useEffect(() => {
    let active = true;
    void loadTextDraft(draftKey).then((saved) => {
      if (active && saved && !touched.current) setText(saved);
    });
    return () => {
      active = false;
    };
    // Kun når feltet åbner; et nyt spørgsmål giver et nyt felt (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function change(next: string) {
    touched.current = true;
    setText(next);
    saveTextDraft(draftKey, next);
  }

  // Dikteret tekst sættes ind ved markøren med mellemrum til ordene omkring.
  function insert(dictated: string) {
    const { start, end } = caret.current ?? { start: text.length, end: text.length };
    const before = text.slice(0, start);
    const after = text.slice(end);
    const lead = before && !/\s$/.test(before) ? ' ' : '';
    const trail = after && !/^\s/.test(after) ? ' ' : '';
    const at = (before + lead + dictated).length;
    change(before + lead + dictated + trail + after);
    caret.current = { start: at, end: at };
  }

  // Står der tekst i feltet, gemmes den først. Ellers går man bare videre.
  function save() {
    if (!text.trim()) return onDone(false);
    saveText.mutateAsync({ topicKey: draftKey.topicKey, text, ...askInput(current) }).then(
      () => {
        deleteTextDraft(draftKey);
        onDone(true);
      },
      () => undefined, // Fejlen vises fra saveText.isError.
    );
  }

  return (
    <View className="w-full gap-4 rounded-box border border-base-300 bg-base-100 px-4 py-5">
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="body" className="font-sans-bold">
          {t('interview.answerLabel')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('interview.writeClose')}
          disabled={busy}
          onPress={onSpeak}
          hitSlop={8}
          className="-mr-1 h-9 w-9 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
        >
          <Icon name="close" size={16} />
        </Pressable>
      </View>
      {saveText.isError && <ErrorToast message={t('interview.saveError')} />}
      <TextInput
        autoFocus
        multiline
        editable={!busy}
        value={text}
        onChangeText={change}
        onSelectionChange={(event) => {
          caret.current = event.nativeEvent.selection;
        }}
        placeholder={t('interview.answerPlaceholder')}
        placeholderTextColor={`${colors.baseContent}99`}
        accessibilityLabel={t('interview.answerLabel')}
        textAlignVertical="top"
        className={`max-h-48 min-h-28 rounded-input bg-base-200/60 px-4 py-3 font-sans text-[17px] leading-[26px] text-base-content ${busy ? 'opacity-60' : ''}`}
      />
      <DictateButton bookId={id} onText={insert} onState={setDictating} />
      <Button
        label={t('interview.save')}
        loading={saveText.isPending}
        disabled={(!text.trim() && !canContinue) || busy}
        onPress={save}
      />
    </View>
  );
}

/**
 * Diktering i skriv-svaret (docs/BOOK_PIPELINE.md, "Diktering"). Et tryk
 * starter mikrofonen, et tryk mere stopper den, og api'en skriver det sagte
 * ned. Lyden bliver i appens cache og gemmes ikke som kladde; fejler
 * nedskrivningen, beholdes den, så "Prøv igen" ikke kræver, at man taler igen.
 */
function DictateButton({
  bookId,
  onText,
  onState,
}: {
  bookId: string;
  onText: (text: string) => void;
  onState: (state: 'idle' | 'recording' | 'writing') => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const recorder = useRecorder();
  const dictate = useDictate(bookId);
  const recording = recorder.recording;
  const state = recorder.state === 'recording' ? 'recording' : dictate.isPending ? 'writing' : 'idle';

  useEffect(() => onState(state), [onState, state]);

  // Både "Stop" og loftet på optagelsen ender her.
  useEffect(() => {
    if (recording) send();
    // Kun en ny optagelse skal sendes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  function send() {
    if (!recording) return;
    dictate.mutate(
      { input: { durationMs: Math.max(1, recording.durationMs) }, audio: audioBody(recording) },
      {
        onSuccess: ({ text }) => {
          recorder.reset();
          if (text) onText(text);
        },
      },
    );
  }

  const label =
    state === 'recording' ? 'interview.dictateStop' : state === 'writing' ? 'interview.dictating' : 'interview.dictate';
  const denied = recorder.error === 'denied';
  const error = recorder.error
    ? t(denied ? 'mobile.interview.dictateDenied' : 'interview.dictateMicFailed')
    : dictate.isError
      ? t('interview.dictateError')
      : null;

  return (
    <View className="gap-3">
      {/* Som de andre optagere: siger det, når et opkald eller Siri afbryder, eller mikrofonen er død. */}
      {recorder.notice ? <Alert message={t(`mobile.interview.${recorder.notice}`)} /> : null}
      {error && (
        <View className="gap-2">
          <Alert message={error} />
          {denied && (
            <Button variant="soft" label={t('mobile.interview.openSettings')} onPress={() => void Linking.openSettings()} />
          )}
          {dictate.isError && recording && <Button variant="soft" label={t('interview.retry')} onPress={send} />}
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(label)}
        accessibilityState={{ disabled: state === 'writing', busy: state === 'writing' }}
        disabled={state === 'writing'}
        onPress={() => (state === 'recording' ? recorder.stop() : void recorder.start())}
        className={`min-h-12 flex-row items-center justify-center gap-2 self-start rounded-field px-5 ${state === 'recording' ? 'bg-accent' : 'bg-base-200 active:bg-base-300'}`}
      >
        {state === 'writing' ? (
          <Loader size={20} label={false} />
        ) : (
          <Icon name="mic" size={20} color={state === 'recording' ? colors.accentContent : colors.baseContent} />
        )}
        <Text variant="body" className={`font-sans-medium ${state === 'recording' ? 'text-accent-content' : ''}`}>
          {t(label)}
        </Text>
      </Pressable>
    </View>
  );
}
