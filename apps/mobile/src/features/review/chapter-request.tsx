import { useCreateChapterRequest, useDecideChapterRequest } from '@storvify/api-client';
import { clock, MAX_WISH_CHARS, wordDiff, type ChapterRequest } from '@storvify/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { MainSlot, SideSlot, Slots } from '../interview/slots';
import { deleteTextDraft, loadTextDraft, saveTextDraft, type TextDraftKey } from '../interview/text-drafts';
import { audioBody, levelTransition, useRecorder } from '../recording';
import { Working } from './parts';

// "Bed om en ændring" (webbens components/book/chapter-request.tsx). Brugeren
// fortæller eller skriver sit ønske, og AI'en laver et forslag, som brugeren
// beholder eller fortryder. Forslaget selv står i kapitlets tekst
// (chapter-screen.tsx). Er et afsnit markeret, står panelet lige under det.

/** Et sendt ønske: i gang, eller et forslag, der venter på Behold/Fortryd. */
export function OpenRequestPanel({
  bookId,
  request,
  quote,
  inline,
  onDecided,
}: {
  bookId: string;
  request: ChapterRequest;
  // Teksten i det afsnit, ønsket gælder.
  quote: string | null;
  // Står lige under afsnittet i stedet for nederst i kapitlet.
  inline: boolean;
  onDecided: () => void;
}) {
  const { t } = useI18n();
  const decide = useDecideChapterRequest(bookId);

  if (request.status === 'pending') {
    return (
      <Box>
        <Working label={t('request.pending')} />
        {quote && <Quote text={quote} />}
        {request.wish && <Wish text={request.wish} />}
      </Box>
    );
  }

  // Under et afsnit: kun de gamle ord, der er skiftet ud, ikke hele afsnittet.
  const proposed = request.paragraphs.find((p) => p.id === request.paragraphId);
  const removed = inline && quote && proposed ? wordDiff(quote, proposed.text).removed : [];
  const answer = (keep: boolean) =>
    decide.mutateAsync({ requestId: request.id, keep }).then(onDecided, () => undefined); // Fejlen vises fra decide.isError.
  return (
    <Box>
      <Text variant="body" className="font-sans-bold" accessibilityLiveRegion="polite">
        {t(inline ? 'request.proposedParagraph' : 'request.proposed')}
      </Text>
      {removed.length > 0 && <Quote label={t('request.before')} text={removed.join(' … ')} />}
      {request.wish && <Wish text={request.wish} />}
      {decide.isError && <ErrorToast message={t('request.decideError')} />}
      <View className="mt-2 gap-2">
        <Button
          label={t('request.keep')}
          loading={decide.isPending && decide.variables.keep}
          disabled={decide.isPending}
          onPress={() => void answer(true)}
        />
        <Button
          variant="ghost"
          label={t('request.discard')}
          loading={decide.isPending && !decide.variables.keep}
          disabled={decide.isPending}
          onPress={() => void answer(false)}
        />
      </View>
    </Box>
  );
}

/** Knappen nederst: først valget mellem et afsnit og hele kapitlet, så feltet. */
export function RequestButton({ onPick, onChapter }: { onPick: () => void; onChapter: () => void }) {
  const { t } = useI18n();
  const [choosing, setChoosing] = useState(false);
  if (!choosing) {
    return <Button variant="soft" icon="pencil" label={t('request.open')} onPress={() => setChoosing(true)} />;
  }
  return (
    <View className="gap-2">
      <Text variant="body" className="mb-1 font-sans-bold">
        {t('request.title')}
      </Text>
      <Button
        variant="soft"
        label={t('request.pickParagraph')}
        onPress={() => {
          setChoosing(false);
          onPick();
        }}
      />
      <Button variant="soft" label={t('request.pickChapter')} onPress={onChapter} />
      <Button variant="ghost" label={t('request.cancel')} onPress={() => setChoosing(false)} />
    </View>
  );
}

// Ønsker, som AI'en forstår: forkort, uddyb, ret fakta og ret tone.
const EXAMPLE_KEYS = [
  'request.example.shorten',
  'request.example.expand',
  'request.example.facts',
  'request.example.tone',
] as const;

/** Feltet, hvor ønsket fortælles eller skrives. */
export function RequestForm({
  bookId,
  index,
  request,
  draftKey,
  paragraphId,
  notSaid = false,
  onClose,
}: {
  bookId: string;
  index: number;
  // Det seneste ønske. Kunne AI'en ikke bruge det, står det over feltet.
  request: ChapterRequest | null;
  draftKey: TextDraftKey;
  // Det markerede afsnit, som ønsket skal gælde. Uden det gælder det kapitlet.
  paragraphId?: string;
  // "Det har jeg ikke sagt": ønsket er det, der er forkert i afsnittet.
  notSaid?: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { colors, textScale } = useTheme();
  const recorder = useRecorder();
  const create = useCreateChapterRequest(bookId, index);
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const touched = useRef(false);

  // Det skrevne ønske ligger som kladde og står der igen næste gang.
  useEffect(() => {
    let active = true;
    void loadTextDraft(draftKey).then((saved) => {
      if (!active || !saved || touched.current) return;
      setText(saved);
      setWriting(true);
    });
    return () => {
      active = false;
    };
    // Kun når feltet åbner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function change(next: string) {
    touched.current = true;
    setText(next);
    saveTextDraft(draftKey, next);
  }

  // mutateAsync, fordi feltet forsvinder, så snart ønsket er sendt. Fejlen
  // vises fra create.isError, og det skrevne eller optagne bliver stående.
  function sendRecording() {
    const { recording } = recorder;
    if (!recording) return;
    create
      .mutateAsync({ audio: audioBody(recording), durationMs: Math.max(1, recording.durationMs), paragraphId, notSaid })
      .then(recorder.reset, () => undefined);
  }
  function sendWritten() {
    create.mutateAsync({ text, paragraphId, notSaid }).then(
      () => deleteTextDraft(draftKey),
      () => undefined,
    );
  }

  const notice =
    request?.status === 'unclear' ? t('request.unclear') : request?.status === 'failed' ? t('request.failed') : null;
  const title = notSaid ? 'request.notSaidTitle' : 'request.title';
  const denied = recorder.error === 'denied';
  const error = create.isError
    ? t('request.sendError')
    : recorder.error
      ? t(denied ? 'mobile.interview.micDenied' : 'interview.micFailed')
      : null;

  return (
    <Box>
      <View className="flex-row items-start gap-3">
        <Text variant="body" className="flex-1 font-sans-bold">
          {t(title)}
        </Text>
        {/* En optagelse i gang kasseres. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('request.close')}
          disabled={create.isPending}
          onPress={() => {
            recorder.discard();
            onClose();
          }}
          hitSlop={8}
          className="-mr-1 -mt-1 h-10 w-10 items-center justify-center rounded-full active:bg-base-300"
        >
          <Icon name="close" size={20} />
        </Pressable>
      </View>
      <Text variant="bodySm" muted>
        {t(notSaid ? 'request.notSaidLead' : paragraphId ? 'request.leadMarked' : 'request.lead')}
      </Text>
      {notice && (
        <View accessibilityLiveRegion="polite" className="flex-row gap-3 rounded-box bg-base-100 px-4 py-3">
          <Icon name="alert" size={20} />
          <Text variant="bodySm" className="flex-1">
            {notice}
          </Text>
        </View>
      )}
      {error && <Alert message={error} />}
      {denied && (
        <Button variant="soft" label={t('mobile.interview.openSettings')} onPress={() => void Linking.openSettings()} />
      )}

      {/* Et tryk på bølgen stopper optagelsen. Et ønske er kort, så der er
          ingen pause og ikke interviewets store optagekort. */}
      {(recorder.state === 'recording' || recorder.state === 'paused') && (
        <View className="items-center gap-3 py-2">
          {recorder.notice && <Alert message={t(`mobile.interview.${recorder.notice}`)} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('interview.stop')}
            onPress={() => recorder.stop()}
            className="h-[88px] w-[88px] items-center justify-center rounded-full bg-accent active:opacity-80"
          >
            <VoiceWave level={recorder.level} />
          </Pressable>
          <View className="flex-row flex-wrap justify-center gap-x-3">
            <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
              {clock(recorder.seconds)}
            </Text>
            <Text variant="body" muted>
              {t('interview.stopHint')}
            </Text>
          </View>
        </View>
      )}

      {/* Som i interviewet: mikrofonen i midten og "Skriv" som et mindre valg. */}
      {recorder.state === 'idle' && !writing && (
        <View className="items-center">
          <Slots>
            {/* Eksemplerne er ønsker om ændringer, så de passer ikke her. */}
            {notSaid ? (
              <View className="flex-1" />
            ) : (
              <SideSlot
                icon={<Icon name="lightbulb" size={20} />}
                label={t('request.examples')}
                onPress={() => setShowExamples(!showExamples)}
              />
            )}
            <MainSlot
              accent
              icon={(color) => <Icon name="mic" size={36} color={color} />}
              label={t('interview.record')}
              onPress={() => {
                create.reset();
                void recorder.start();
              }}
            />
            <SideSlot
              icon={<Icon name="keyboard" size={20} />}
              label={t('interview.write')}
              accessibilityLabel={t('interview.writeInstead')}
              onPress={() => setWriting(true)}
            />
          </Slots>
        </View>
      )}
      {recorder.state === 'idle' && !writing && showExamples && (
        <View accessibilityLiveRegion="polite" className="flex-row flex-wrap justify-center gap-2">
          {EXAMPLE_KEYS.map((key) => (
            // Et tryk åbner skrivefeltet med teksten i.
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => {
                change(t(key));
                setShowExamples(false);
                setWriting(true);
              }}
              className="min-h-11 justify-center rounded-full bg-base-100 px-4 py-2 active:bg-base-300"
            >
              <Text variant="bodySm" className="font-sans-medium">
                {t(key)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {recorder.state === 'idle' && writing && (
        <View className="gap-3">
          <TextInput
            autoFocus
            multiline
            editable={!create.isPending}
            value={text}
            onChangeText={change}
            placeholder={t(notSaid ? 'request.notSaidPlaceholder' : 'request.placeholder')}
            placeholderTextColor={`${colors.baseContent}99`}
            accessibilityLabel={t(title)}
            maxLength={MAX_WISH_CHARS}
            textAlignVertical="top"
            style={{ fontSize: 18 * textScale, lineHeight: 27 * textScale }}
            className="max-h-48 min-h-28 rounded-input border border-field bg-base-100 px-4 py-3 font-sans text-base-content"
          />
          <Button
            label={t('request.send')}
            loading={create.isPending}
            disabled={!text.trim()}
            onPress={sendWritten}
          />
          <Button
            variant="ghost"
            icon="mic"
            label={t('request.speakInstead')}
            disabled={create.isPending}
            onPress={() => setWriting(false)}
          />
        </View>
      )}

      {recorder.state === 'recorded' && (
        <View className="gap-2">
          <View accessibilityLiveRegion="polite" className="mb-1 flex-row flex-wrap gap-x-3">
            <Text variant="body">{t('request.recorded')}</Text>
            <Text variant="body" muted style={{ fontVariant: ['tabular-nums'] }}>
              {clock(recorder.seconds)}
            </Text>
          </View>
          <Button label={t('request.send')} loading={create.isPending} onPress={sendRecording} />
          <Button
            variant="ghost"
            label={t('interview.redo')}
            disabled={create.isPending}
            onPress={() => {
              recorder.reset();
              create.reset();
            }}
          />
        </View>
      )}
    </Box>
  );
}

export function Box({ children }: { children: ReactNode }) {
  return <View className="gap-3 rounded-box border border-base-300 bg-base-200 p-5">{children}</View>;
}

// Afsnittet, ønsket gælder, kort citeret, eller de ord et forslag skifter ud.
function Quote({ text, label }: { text: string; label?: string }) {
  return (
    <View className="border-l-4 border-primary/40 pl-3">
      <Text variant="bodySm" muted numberOfLines={3}>
        {label ? <Text variant="bodySm" className="font-sans-bold">{`${label} `}</Text> : null}
        {text}
      </Text>
    </View>
  );
}

function Wish({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <Text variant="bodySm" muted>
      {t('request.yourWish', { wish: text })}
    </Text>
  );
}

// Stregernes form: højest i midten. REST er højden, når man tier.
const WAVE_SHAPE = [0.55, 0.8, 1, 0.8, 0.55];
const WAVE_REST = 0.25;
// Niveauet i dBFS, der regnes som stilhed og som fuld stemme.
const QUIET_DB = -50;
const LOUD_DB = -10;

// Fem streger, der følger stemmen, så man kan se, at man bliver hørt.
function VoiceWave({ level }: { level: number | null }) {
  const still = useReducedMotion();
  const loudness =
    still || level === null ? 0 : Math.min(1, Math.max(0, (level - QUIET_DB) / (LOUD_DB - QUIET_DB)));
  return (
    <View className="h-9 flex-row items-center gap-1">
      {WAVE_SHAPE.map((shape, i) => (
        <Animated.View
          key={i}
          style={[{ height: `${(WAVE_REST + (1 - WAVE_REST) * loudness * shape) * 100}%` }, levelTransition('height')]}
          className="w-1 rounded-full bg-accent-content"
        />
      ))}
    </View>
  );
}
