import {
  queryKeys,
  useBookVoice,
  useChooseQuestion,
  useReportFollowUp,
  useSaveAudioAnswer,
  useSetTopicShape,
  useUpdateTopics,
} from '@storvify/api-client';
import {
  answeredMainQuestions,
  answeredQuestions,
  askInput,
  bookPath,
  followUpOrder,
  followUpQueue,
  mainAsk,
  mainQuestions,
  minimumMinutes,
  reserveAsk,
  skipUnderway,
  TOPIC_QUESTIONS,
  topicMinutes,
  type Ask,
  type BookAnswers,
  type BookStory,
  type TopicFollowUp,
  type TopicShape,
} from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { latestDraftTopic, loadDraft, audioBody, useAnswerParts, useRecorder, type Recording } from '../recording';
import { InterviewGuide, interviewGuideSeen, TellingGuide, VoiceConsentSheet, voiceAsked } from './guides';
import { Finished, Ideas, SavingAnswer, ToldButton } from './parts';
import { RecordingCard } from './recording-card';
import { ReportSheet, ShapeSheet, TopicSheet } from './sheets';
import { MainSlot, SideSlot, Slots } from './slots';
import { deleteTopicTextDrafts } from './text-drafts';
import { ToldSheet } from './told-sheet';
import { TopicBar } from './topic-progress';
import { WriteCard } from './write-card';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';
import { usePageGutter } from '../../lib/tablet';

// Så længe ventes der på emnets næste spørgsmål, før man får valget mellem at
// fortælle mere om emnet og gå videre.
const WAIT_MS = 90_000;

// Faste ledetråde til spørgsmål uden egne.
const STUCK_PROMPTS = {
  deeper: ['interview.stuck.deeper.1', 'interview.stuck.deeper.2', 'interview.stuck.deeper.3'],
  new_angle: ['interview.stuck.newAngle.1', 'interview.stuck.newAngle.2', 'interview.stuck.newAngle.3'],
  reserve: ['interview.stuck.reserve.1', 'interview.stuck.reserve.2', 'interview.stuck.reserve.3'],
} as const;

/**
 * Interviewet i appen: webbens pages/book/interview.tsx med samme regler (se
 * kommentarerne dér). Ét emne ad gangen: spørgsmålet stort, ledetrådene
 * under, og mikrofonen fast i bunden med det fortalte til venstre og skriv
 * til højre. Optagelsen, dens dele og kladderne kommer fra features/recording.
 *
 * Adressens parametre er de samme som på web: ?topic= åbner et emne,
 * ?more=1 er runde 2, ?main= og ?question= vælger et spørgsmål, og ?write=1
 * åbner med skrivefeltet. Mini-guiden står ikke i adressen her, fordi en app
 * ikke genindlæses.
 */
export function InterviewScreen({
  id,
  bookId,
  topicGoal,
  userId,
  topics,
  answerTopics,
  answerCount,
  enough,
  shape,
}: {
  // id er bogen i adressen; kladderne gemmes under uuid'en (bookId).
  id: string;
  bookId: string;
  // Emnets mål i minutter.
  topicGoal: number;
  userId: string;
  topics: BookStory['topics'];
  answerTopics: BookAnswers['topics'];
  answerCount: number;
  enough: boolean;
  shape: TopicShape | null;
}) {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  const params = useLocalSearchParams<{ topic?: string; more?: string; main?: string; question?: string; write?: string }>();
  const fromParam = topics.findIndex((topic) => topic.key === params.topic);
  const firstOpen = topics.findIndex((topic) => topic.status !== 'done');
  const [more, setMore] = useState(params.more === '1');
  const moreOrder = () =>
    followUpOrder(
      topics.map((item) => ({
        key: item.key,
        minutes: topicMinutes(answerTopics.find((a) => a.key === item.key)?.answers ?? []),
      })),
    );
  const moreStart = (keys: string[]) => {
    const ready = keys.find((key) => (topics.find((item) => item.key === key)?.followUps.length ?? 0) > 0);
    return topics.findIndex((item) => item.key === (ready ?? keys[0]));
  };
  const initialIndex =
    fromParam !== -1 ? fromParam : more ? moreStart(moreOrder()) : firstOpen === -1 ? topics.length : firstOpen;
  const [index, setIndex] = useState(initialIndex);
  const [chosen, setChosen] = useState<Ask | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [justAnswered, setJustAnswered] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const [enoughAtStart, setEnoughAtStart] = useState(enough);
  const [restored, setRestored] = useState(false);
  const [parked, setParked] = useState(false);
  const [detached, setDetached] = useState(false);
  const recorder = useRecorder();
  const recording = recorder.state;
  const seconds = recorder.seconds;
  const saveAudio = useSaveAudioAnswer(id);
  const parts = useAnswerParts(id, userId, bookId);
  const skip = useUpdateTopics(id, locale);
  const skipping = skipUnderway(
    skip.isPending,
    skip.variables?.topics ?? [],
    topics.map((item) => item.key),
  );
  const choose = useChooseQuestion(id, locale);
  const [pickingTopic, setPickingTopic] = useState(false);
  const setShape = useSetTopicShape(id, locale);
  const [switchingTo, setSwitchingTo] = useState<TopicShape | null>(null);
  const [helping, setHelping] = useState(false);
  const otherShape: TopicShape = shape === 'open' ? 'broad' : 'open';
  const report = useReportFollowUp(id, locale);
  const [reporting, setReporting] = useState<TopicFollowUp | null>(null);
  const saving = saveAudio.isPending;
  const saveFailed = saveAudio.isError;

  // Første gang man skal fortælle (endnu ingen svar): uden samtykke 2 spørges
  // der om stemmen først, og så kommer mini-guiden, hvis den ikke er set.
  const voice = useBookVoice(id);
  const [askVoice, setAskVoice] = useState(false);
  const [guiding, setGuiding] = useState(false);
  const guideShown = useRef(false);
  useEffect(() => {
    if (guideShown.current || answerCount > 0 || !voice.data) return;
    guideShown.current = true;
    const consented = voice.data.consented;
    void (async () => {
      if (!consented && !(await voiceAsked(id))) setAskVoice(true);
      else if (!(await interviewGuideSeen())) setGuiding(true);
    })();
  }, [answerCount, voice.data, id]);

  async function voiceAnswered() {
    setAskVoice(false);
    if (!(await interviewGuideSeen())) setGuiding(true);
  }

  const [showTold, setShowTold] = useState(false);
  const [writing, setWriting] = useState(params.write === '1');
  const reached = more && enough && !enoughAtStart;
  const topic = reached && recording === 'idle' && !showTold && !writing ? undefined : topics[index];
  const topicKey = topic?.key;
  const told = (answerTopics.find((item) => item.key === topicKey)?.answers ?? []).filter(
    (answer) => answer.text !== '',
  );
  const mains = topic ? mainQuestions(topic, t) : [];
  const answeredMains = new Set([
    ...answeredMainQuestions(told),
    ...mains.flatMap((_, i) => (justAnswered.includes(`${topicKey}/main-${i}`) ? [i] : [])),
  ]);
  const nextMain = mains.findIndex((_, i) => !answeredMains.has(i));
  const followUps = (topic?.status === 'done' ? topic.followUps : []).filter(
    (question) =>
      !justAnswered.includes(question.id) && !told.some((answer) => answer.followUp?.id === question.id),
  );
  const toldMinutes = minimumMinutes(told) + (topic ? parts.pendingMs(topic.key) : 0) / 60_000;
  const minimum = topic?.followUpMinutes ?? null;
  const belowMinimum = minimum !== null && toldMinutes < minimum;
  const waitingNow =
    waiting && !timedOut && !belowMinimum && nextMain === -1 && followUps.length === 0 && chosen === null;
  const linkedMain = Number(params.main);
  const linked: Ask | undefined =
    followUps.find((question) => question.id === params.question) ??
    (params.main !== undefined && mains[linkedMain] ? mainAsk(linkedMain, mains[linkedMain].text) : undefined);
  const current: Ask | undefined =
    chosen ??
    linked ??
    (nextMain !== -1
      ? mainAsk(nextMain, mains[nextMain]!.text)
      : followUpQueue(
          followUps,
          told.flatMap((answer) => (answer.followUp ? [answer.followUp.kind] : [])),
        )[0]);
  const followUp = current?.kind === 'main' ? undefined : current;
  const minimumShare =
    minimum !== null && !followUp ? (toldMinutes + (seconds - recorder.partStart) / 60) / minimum : undefined;
  const minutesLeft =
    minimum !== null && minimumShare !== undefined ? Math.max(1, Math.ceil(minimum * (1 - minimumShare))) : undefined;
  const canSwitchShape = shape !== null && topic?.shape === shape && !followUp && !waitingNow;
  const way = !topic ? null : minimum !== null ? 'open' : topic.ideas ? 'broad' : null;
  const main = current?.kind === 'main' ? current.main : current ? undefined : 0;
  const mainQuestion = main === undefined ? undefined : mains[main];
  const reserveId = current?.kind === 'main' ? current.reserveId : undefined;
  const asking = followUp?.text ?? (reserveId ? current!.text : mainQuestion?.text);
  const subtopic = followUp || reserveId ? null : (mainQuestion?.subtopic ?? null);
  const ownPrompts = followUp
    ? followUp.prompts
    : reserveId
      ? (mainQuestion?.reserves.find((reserve) => reserve.id === reserveId)?.prompts ?? [])
      : (mainQuestion?.prompts ?? []);
  const prompts =
    ownPrompts.length > 0 || (!followUp && !reserveId)
      ? ownPrompts
      : STUCK_PROMPTS[followUp?.kind ?? 'reserve'].map((key) => t(key));
  const ideas = (minimum !== null || topic?.ideas === true) && !followUp && !reserveId;
  const answered = answeredQuestions(told, mains.length);
  const fresh = followUp
    ? !told.some((answer) => answer.followUp?.id === followUp.id)
    : !answeredMains.has(main ?? 0);
  const extra = fresh && answered >= TOPIC_QUESTIONS;
  const spareDone = Math.max(0, answered - answeredMains.size);
  const filled = Array.from({ length: TOPIC_QUESTIONS }, (_, i) =>
    i < mains.length ? answeredMains.has(i) : i - mains.length < spareDone,
  );
  const step = !fresh || extra ? undefined : followUp ? filled.indexOf(false) + 1 || undefined : (main ?? 0) + 1;
  const questionLabel = extra
    ? t('interview.extraQuestionShort')
    : followUp
      ? t(`interview.followUpShort.${followUp.kind}`)
      : null;
  // "Et andet spørgsmål": det næste i samme trin og forfra efter det sidste.
  const alternatives: { ask: Ask; optionKey?: string }[] = followUp
    ? followUps.map((question) => ({ ask: question }))
    : main !== undefined && mainQuestion
      ? [
          ...(mainQuestion.options.length > 1
            ? mainQuestion.options.map((option) => ({ ask: mainAsk(main, option.question), optionKey: option.key }))
            : [{ ask: mainAsk(main, mainQuestion.text) }]),
          ...(answeredMains.has(main)
            ? []
            : mainQuestion.reserves.map((reserve) => ({ ask: reserveAsk(main, reserve.id, reserve.text) }))),
        ]
      : [];
  const position = alternatives.findIndex(({ ask }) =>
    followUp
      ? ask.id === followUp.id
      : reserveId
        ? ask.kind === 'main' && ask.reserveId === reserveId
        : ask.text === mainQuestion?.text,
  );
  function swapQuestion() {
    if (!topic) return;
    const { ask, optionKey } = alternatives[(position + 1) % alternatives.length]!;
    if (optionKey && ask.kind === 'main') {
      setChosen(mainAsk(ask.main, ''));
      choose.mutate({ topicKey: topic.key, optionKey, question: ask.main });
    } else setChosen(ask);
  }

  // Mens der ventes, hentes emnets spørgsmål og svar igen hvert tredje sekund.
  useEffect(() => {
    if (!waitingNow) return;
    const poll = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.story(id, locale) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.answers(id, locale) });
    }, 3000);
    const stop = setTimeout(() => setTimedOut(true), WAIT_MS);
    return () => {
      clearInterval(poll);
      clearTimeout(stop);
    };
  }, [waitingNow, queryClient, id, locale]);

  // Uden et bestemt emne i adressen åbner interviewet, hvor der ligger en kladde.
  useEffect(() => {
    if (fromParam !== -1) return;
    let active = true;
    void latestDraftTopic(userId, bookId).then((key) => {
      const found = topics.findIndex((item) => item.key === key);
      if (active && found !== -1) setIndex((at) => (at === initialIndex ? found : at));
    });
    return () => {
      active = false;
    };
    // Kun når skærmen åbner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ligger der en kladde til emnet, hentes den ind som en færdig optagelse.
  useEffect(() => {
    if (!topicKey) return;
    let active = true;
    const key = { userId, bookId, topicKey };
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
  }, [userId, bookId, topicKey]);

  function reset() {
    recorder.reset();
    setRestored(false);
    setParked(false);
    setDetached(false);
    saveAudio.reset();
  }
  const nextIndex = (() => {
    if (more) return (index + 1) % topics.length;
    const after = topics.map((_, j) => (index + 1 + j) % topics.length).slice(0, -1);
    return after.find((j) => topics[j]?.status !== 'done') ?? topics.length;
  })();
  function next() {
    goTo(nextIndex);
  }
  function goTo(to: number) {
    reset();
    resetQuestion();
    setIndex(to);
  }
  // "Skift emne", også midt i en optagelse: den lægges til side som kladde.
  function changeTopic(to: number) {
    if (recording === 'idle') {
      goTo(to);
      return;
    }
    if (to === index) return;
    recorder.park();
    setRestored(false);
    setParked(false);
    setDetached(false);
    saveAudio.reset();
    resetQuestion();
    setIndex(to);
  }
  function startMore() {
    reset();
    setEnoughAtStart(enough);
    setMore(true);
    resetQuestion();
    setIndex(moreStart(moreOrder()));
  }
  function resetQuestion() {
    setChosen(null);
    setWaiting(false);
    setTimedOut(false);
  }
  // Efter et gemt svar: videre til næste emne, når emnets tre trin er
  // besvaret; ellers næste hovedspørgsmål, eller der ventes på et opfølgende.
  function afterSave(question: Ask | undefined) {
    const asked = question ?? mainAsk(0, '');
    const saved = {
      text: '…',
      question: asked.kind === 'main' ? null : asked.text,
      questionIndex: asked.kind === 'main' ? asked.main : null,
    };
    if (parked) setDetached(true);
    else if (answeredQuestions([...told, saved], mains.length) >= TOPIC_QUESTIONS) {
      next();
      return;
    } else reset();
    resetQuestion();
    setJustAnswered((ids) => [...ids, asked.kind === 'main' ? `${topicKey}/main-${asked.main}` : asked.id]);
    const left = mains.some((_, i) => i !== (asked.kind === 'main' ? asked.main : -1) && !answeredMains.has(i));
    if (!left) setWaiting(true);
  }
  function save() {
    if (recorder.recording) saveRecording(recorder.recording);
  }
  // Krydset på optageren: optagelsen holder pause og venter.
  function park() {
    recorder.pause();
    setParked(true);
  }
  function saveRecording(done: Recording) {
    if (!topic) return;
    // En kladde fra et tidligere besøg, eller en optagelse, der ventede, mens
    // der blev gemt et skrevet svar, gemmes uden spørgsmål.
    const loose = restored || detached;
    saveAudio.mutate(
      {
        input: { topicKey: topic.key, durationMs: done.durationMs, ...askInput(loose ? undefined : (current ?? mainAsk(0, ''))) },
        audio: audioBody(done),
      },
      { onSuccess: () => afterSave(loose ? undefined : current) },
    );
  }
  // Taler man længere end et svar må være, gemmes hver færdig del som et svar
  // til samme spørgsmål, mens man taler videre (useAnswerParts).
  function startRecording(offsetSeconds = 0) {
    if (!topic) return Promise.resolve(false);
    const key = { userId, bookId, topicKey: topic.key };
    const asked = current;
    const input = { topicKey: topic.key, ...askInput(current ?? mainAsk(0, '')) };
    return recorder.start(key, {
      offsetSeconds,
      onPart: (part) => {
        if (asked) setChosen(asked);
        void parts.add(key, part, input);
      },
    });
  }
  // Fortsæt på en kladde: den gemte del gemmes som et svar, og optagelsen
  // fortsætter som et nyt svar til samme emne, med tiden, hvor den slap.
  async function continueDraft() {
    const saved = recorder.recording;
    if (!topic || !saved) return;
    if (!(await startRecording(seconds))) return;
    setRestored(false);
    void parts.add({ userId, bookId, topicKey: topic.key }, saved, { topicKey: topic.key });
  }
  function skipTopic() {
    if (!topic) return;
    deleteTopicTextDrafts({ userId, bookId, topicKey: topic.key });
    reset();
    resetQuestion();
    skip.mutate({ topics: topics.filter((item) => item !== topic).map((item) => item.key) });
  }
  function closeInterview() {
    if (router.canGoBack()) router.back();
    else router.replace(bookPath(id, 'story') as Href);
  }

  const done = topics.filter((item) => item.status === 'done').length;
  const busy = choose.isPending || skipping;
  const micError = recorder.error;
  const action = (icon: IconName, label: string, onPress: () => void, disabled: boolean) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-11 flex-row items-center gap-2 rounded-field px-4 active:bg-base-200 ${disabled ? 'opacity-50' : ''}`}
    >
      <Icon name={icon} size={16} />
      <Text variant="bodySm" className="font-sans-medium">
        {label}
      </Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base-100">
      {/* Toppen: luk, emnet (åbner listen med emner) og hjælp. */}
      <View style={{ paddingTop: insets.top }} className="bg-base-100">
        <View className="h-16 flex-row items-center gap-3 px-4 md:h-[76px] md:px-[24px]">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('interview.close')}
            onPress={closeInterview}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
          >
            <Icon name="close" size={20} />
          </Pressable>
          <View className="min-w-0 flex-1 items-center">
            {topic && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${topic.title}, ${t('interview.topic', { current: index + 1, total: topics.length })}`}
                accessibilityHint={t('interview.changeTopic')}
                disabled={topics.length < 2 || recording !== 'idle' || saving || busy}
                onPress={() => setPickingTopic(true)}
                className="max-w-full flex-row items-center gap-2.5 rounded-full bg-base-200 py-1 pl-4 pr-1 active:bg-base-300"
              >
                <Text variant="bodySm" numberOfLines={1} className="shrink font-sans-medium">
                  {topic.title}
                </Text>
                <View className="flex-row items-center gap-1 rounded-full bg-base-300/40 py-0.5 pl-2.5 pr-1.5">
                  <Text className="font-sans text-[13px] leading-[18px]" style={{ fontVariant: ['tabular-nums'] }}>
                    {t('interview.topicShort', { current: index + 1, total: topics.length })}
                  </Text>
                  {topics.length > 1 && <Icon name="chevronDown" size={16} />}
                </View>
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('interview.howItWorks')}
            onPress={() => (way ? setHelping(true) : setGuiding(true))}
            hitSlop={8}
            className="h-11 w-11 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
          >
            <Icon name="help" size={20} />
          </Pressable>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="px-4 pb-6" contentContainerStyle={gutter} keyboardShouldPersistTaps="handled">
        {topic ? (
          <View key={topic.key} className="mt-4 md:mt-[32px]">
            {waitingNow ? (
              <View accessibilityLiveRegion="polite" className="gap-4">
                <Text variant="label" muted>
                  {t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
                </Text>
                <Text variant="h1" accessibilityRole="header">
                  {t('interview.waitingTitle')}
                </Text>
                <Text variant="body" muted>
                  {t('interview.waitingLead')}
                </Text>
                <View className="self-start">
                  <Loader size={24} label={false} />
                </View>
              </View>
            ) : (
              <>
                {waiting && timedOut && !current && (
                  <Text variant="body" muted className="mb-4">
                    {t('interview.waitingGaveUp')}
                  </Text>
                )}
                {((minimum === null && !extra) || questionLabel || followUp) && (
                  <View className="mb-3 flex-row items-center justify-between gap-4">
                    <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                      {minimum === null && !extra && (
                        <>
                          <TopicBar answered={answered} current={step} filled={filled} />
                          <Text
                            variant="label"
                            muted
                            accessibilityLabel={t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
                          >
                            {t('interview.answeredShort', { done: step ?? answered, total: TOPIC_QUESTIONS })}
                          </Text>
                        </>
                      )}
                      {subtopic && (
                        <Text variant="label" muted numberOfLines={1} className="shrink">
                          {subtopic}
                        </Text>
                      )}
                      {questionLabel && (
                        <View className="rounded-full bg-base-200 px-2 py-0.5">
                          <Text className="font-sans-bold text-[12px] leading-[16px]">{questionLabel}</Text>
                        </View>
                      )}
                    </View>
                    {followUp && recording === 'idle' && !writing && followUps.some((q) => q.id === followUp.id) && (
                      <Pressable accessibilityRole="button" onPress={() => setReporting(followUp)} hitSlop={8}>
                        <Text variant="bodySm" muted className="underline">
                          {t('interview.report.open')}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                )}
                <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[32px] md:text-[32px] md:leading-[40px]">
                  {asking}
                </Text>
              </>
            )}

            {/* Ledetrådene er hjælp, ikke en tjekliste. */}
            {!waitingNow && prompts.length > 0 && (
              <View className="-mx-4 mt-6 border-y border-base-300 bg-base-200 px-4 py-4 md:mx-0 md:rounded-box md:border md:px-[24px] md:py-[24px]">
                {ideas ? (
                  <>
                    <Text variant="bodySm" muted className="mb-3 font-sans-medium">
                      {t('interview.ideasTitle')}
                    </Text>
                    <Ideas key={asking} prompts={prompts} />
                  </>
                ) : (
                  <>
                    <Text variant="label" muted className="mb-3">
                      {t('interview.promptsTitle')}
                    </Text>
                    <View className="gap-2">
                      {prompts.map((prompt) => (
                        <View key={prompt} className="flex-row gap-2.5">
                          <View className="mt-[11px] h-1.5 w-1.5 rounded-full bg-primary" />
                          <Text variant="body" className="flex-1 text-[17px] leading-[24px] md:text-[19px] md:leading-[28px]">
                            {prompt}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </View>
            )}

            {/* Man bestemmer selv retningen, så længe man ikke er i gang med at svare. */}
            {!writing && (canSwitchShape || alternatives.length > 1 || topic.skippable || topics.length > 1) && (
              <View className="-mx-2 mt-5 flex-row flex-wrap gap-1">
                {canSwitchShape &&
                  action('switch', t(`interview.shape.${otherShape}.button`), () => setSwitchingTo(otherShape), saving || busy)}
                {alternatives.length > 1 && action('retry', t('interview.swap'), swapQuestion, recording !== 'idle' || busy)}
                {topic.skippable && action('chevronRight', t('interview.skip'), skipTopic, recording !== 'idle' || busy)}
                {topics.length > 1 &&
                  action('list', t('interview.changeTopic'), () => setPickingTopic(true), recording !== 'idle' || saving || busy)}
              </View>
            )}
            {(choose.isError || skip.isError) && (
              <ErrorToast message={t('flow.error')} />
            )}
          </View>
        ) : (
          <Finished id={id} topics={done} total={topics.length} answers={answerCount} enough={enough} onMore={startMore} />
        )}
      </ScrollView>

      {/* Handlingerne står fast nederst på en sandfarvet bund. */}
      {topic && (
        <View
          style={{ paddingBottom: Math.max(16, insets.bottom), ...gutter }}
          className="items-center gap-3 border-t border-base-300 bg-base-200 px-4 pt-4"
        >
          {recorder.notice && <Alert message={t(`mobile.interview.${recorder.notice}`)} />}
          {(micError || saveFailed) && (
            <View className="w-full gap-2">
              <Alert
                message={t(
                  saveFailed ? 'interview.saveError' : micError === 'denied' ? 'mobile.interview.micDenied' : 'interview.micFailed',
                )}
              />
              {micError === 'denied' && !saveFailed && (
                <Button variant="soft" label={t('mobile.interview.openSettings')} onPress={() => void Linking.openSettings()} />
              )}
            </View>
          )}
          {parts.failed && (
            <View className="w-full gap-2">
              <Alert message={t('interview.draftPartError')} />
              <Button variant="soft" label={t('interview.retry')} onPress={parts.retry} />
            </View>
          )}

          {(recording === 'recording' || recording === 'paused') && !parked && (
            <RecordingCard
              level={recorder.level}
              seconds={seconds}
              paused={recording === 'paused'}
              onPause={recorder.pause}
              onResume={recorder.resume}
              onRestart={recorder.discard}
              onFinish={() => recorder.stop(saveRecording)}
              progress={minimumShare}
              minutesLeft={minutesLeft}
              onClose={park}
            />
          )}

          {/* Lukket optager: midten er "Fortsæt", der åbner optagelsen igen. */}
          {parked && recording !== 'idle' && !writing && (
            <Slots>
              <ToldButton answers={told} goal={topicGoal} onOpen={() => setShowTold(true)} />
              <MainSlot
                accent
                icon={(color) => <Icon name="mic" size={36} color={color} />}
                label={t('interview.resume')}
                onPress={() => setParked(false)}
              />
              <SideSlot
                icon={<Icon name="keyboard" size={20} />}
                label={t('interview.write')}
                accessibilityLabel={t('interview.writeInstead')}
                onPress={() => setWriting(true)}
              />
            </Slots>
          )}

          {/* Tre faste pladser: det fortalte, mikrofonen og skriv. */}
          {recording === 'idle' && !writing && (
            <Slots>
              <ToldButton answers={told} goal={topicGoal} onOpen={() => setShowTold(true)} />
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
          )}

          {(recording === 'idle' || parked) && writing && (
            <WriteCard
              // Ét felt og én kladde pr. spørgsmål, så teksten ikke følger med til det næste.
              key={`${topic.key}/${(current ?? mainAsk(0, '')).id}`}
              id={id}
              draftKey={{ userId, bookId, topicKey: topic.key, question: (current ?? mainAsk(0, '')).id }}
              current={current ?? mainAsk(0, mains[0]?.text ?? '')}
              canContinue={told.length > 0}
              onSpeak={() => setWriting(false)}
              onDone={(saved) => {
                setWriting(false);
                if (saved) afterSave(current);
                else if (answered >= TOPIC_QUESTIONS && !parked) next();
              }}
            />
          )}

          {/* En kladde fra et tidligere besøg står som en optagelse på pause, "Fra sidst". */}
          {recording === 'recorded' && restored && !saving && !parked && (
            <RecordingCard
              level={null}
              seconds={seconds}
              paused
              pausedLabel={t('interview.draftShort')}
              onPause={() => undefined}
              onResume={() => void continueDraft()}
              onRestart={reset}
              onFinish={save}
              progress={minimumShare}
              minutesLeft={minutesLeft}
              onClose={park}
            />
          )}

          {/* Lyden gemmes af sig selv efter "Færdig". Fejler det, kan man prøve igen eller optage forfra. */}
          {recording === 'recorded' && !(restored && !saving) && (
            <View accessibilityLiveRegion="polite" className="w-full">
              {saving ? (
                <SavingAnswer />
              ) : (
                <View className="gap-2">
                  <Button label={t('interview.save')} onPress={save} />
                  <Button variant="ghost" label={t('interview.redo')} onPress={reset} />
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {pickingTopic && (
        <TopicSheet
          topics={topics}
          answerTopics={answerTopics}
          current={index}
          onChoose={changeTopic}
          onClose={() => setPickingTopic(false)}
        />
      )}
      {switchingTo && topic && (
        <ShapeSheet
          to={switchingTo}
          startedTopic={topic.status === 'done' ? topic.title : null}
          pending={setShape.isPending}
          failed={setShape.isError}
          onConfirm={(close) =>
            setShape.mutate(switchingTo, {
              onSuccess: () => {
                setChosen(null);
                close();
              },
            })
          }
          onClose={() => {
            setShape.reset();
            setSwitchingTo(null);
          }}
        />
      )}
      {reporting && (
        <ReportSheet
          question={reporting.text}
          onSend={(reason, note) => {
            report.mutate({ followUpId: reporting.id, input: { reason, note } });
            if (followUp?.id === reporting.id) setChosen(null);
          }}
          onClose={() => setReporting(null)}
        />
      )}
      {showTold && topic && (
        <ToldSheet
          id={id}
          topic={topic}
          mains={mains.map((question) => question.text)}
          answers={told}
          open={
            nextMain === -1
              ? followUps
              : mains.flatMap((question, i) => (answeredMains.has(i) ? [] : [mainAsk(i, question.text)]))
          }
          onPick={setChosen}
          onClose={() => setShowTold(false)}
        />
      )}
      {helping && way && (
        <TellingGuide
          onClose={() => setHelping(false)}
          way={way}
          minimum={minimum}
          canSwitch={shape !== null && topic?.shape === shape}
        />
      )}
      {guiding && <InterviewGuide onClose={() => setGuiding(false)} />}
      {askVoice && <VoiceConsentSheet bookId={id} onDone={() => void voiceAnswered()} />}
    </KeyboardAvoidingView>
  );
}
