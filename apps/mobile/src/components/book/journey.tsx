import { queryKeys, useBookAudio, useBookFacts, useBookOutline } from '@storvify/api-client';
import {
  answeredQuestions,
  bookPages,
  bookPath,
  mainCount,
  TOPIC_QUESTIONS,
  type Book,
  type BookAnswers,
  type BookStory,
  type TopicStatus,
} from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from '../icons';
import { ProgressBar } from '../ui/progress-bar';
import { Text } from '../ui/text';
import { BlockedAudioCard } from './blocked-audio';
import { NowDot, WorkingArc } from './motion';
import { WaitingProgress } from './waiting-progress';

// Bogens rejse i overblikket, som Journey i apps/app/src/pages/book/story.tsx.

export type NextStep = { to: string; label: 'journey.checkFacts' | 'journey.readBook' | 'journey.hearSample' };

// Det næste skridt efter interviewet, når brugeren selv skal gøre noget. Null,
// mens Storvify arbejder (fx skriver smagsprøven).
export function nextStep(book: Book): NextStep | null {
  const { stage, actor } = book.progress;
  if (stage === 'facts' && actor !== 'storvify') return { to: bookPath(book, 'facts'), label: 'journey.checkFacts' };
  if (stage === 'review') return { to: bookPath(book, 'review'), label: 'journey.readBook' };
  if (stage === 'sample' && actor !== 'storvify') return { to: bookPath(book, 'sample'), label: 'journey.hearSample' };
  return null;
}

// Den rolige knap i rejsen og i overblikkets bokse (JOURNEY_BUTTON i apps/app).
// Den tydelige knap videre står fast i bunden. onCard: knappen står på et
// kort (base-200), så den får sidens flade.
export function PillLink({
  label,
  onPress,
  icon,
  chevron = false,
  onCard = false,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  chevron?: boolean;
  onCard?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      className={`mt-3 min-h-11 flex-row items-center gap-1.5 self-start rounded-full px-5 ${onCard ? 'bg-base-100 active:bg-base-300' : 'bg-base-200 active:bg-base-300'}`}
    >
      {icon ? <Icon name={icon} size={16} /> : null}
      <Text variant="bodySm" className="font-sans-medium">
        {label}
      </Text>
      {chevron ? <Icon name="chevronRight" size={16} /> : null}
    </Pressable>
  );
}

type StageState = 'done' | 'current' | 'upcoming';

// Rejsen, som brugeren ser den. Backendens trin samles: dispositionen, kapitel
// 1 og smagsprøven er ét trin. Efter købet er der to: gennemlæsningen (vi
// skriver resten, så læser og godkender brugeren) og oplæsningen.
type JourneyStep = 'setup' | 'interview' | 'memories' | 'facts' | 'sample' | 'review' | 'voicing';

function journeySteps(book: Book): JourneyStep[] {
  const told = book.flow.filter(
    (stage): stage is 'setup' | 'interview' | 'memories' | 'facts' =>
      stage === 'setup' || stage === 'interview' || stage === 'memories' || stage === 'facts',
  );
  return [...told, 'sample', 'review', 'voicing'];
}

function currentJourneyStep(book: Book): JourneyStep | null {
  const { stage } = book.progress;
  if (stage === 'outline') return 'sample';
  if (stage === 'writing') return 'review';
  if (stage === 'ready' || stage === 'unknown') return null;
  return stage;
}

// Hele bogens rejse som en lodret tidslinje. Stregen er udfyldt op til det
// aktuelle trin, og hvert trins tilstand står også i skærmlæserens tekst, så
// den ikke kun vises med farve. Kommende trin viser kun navnet, som på mobil
// på web. Det næste emne i interviewet er markeret "Næste".
export function Journey({
  book,
  topics,
  nextKey,
  editable,
  enough,
  full,
  answerTopics,
}: {
  book: Book;
  topics: BookStory['topics'];
  nextKey: string | undefined;
  editable: boolean;
  // Der er fortalt nok til bogen: emnerne kan kun udvides, ikke rettes.
  enough: boolean;
  // Bogen har det højeste antal emner: der er intet at tilføje.
  full: boolean;
  // Svarene pr. emne. Tom, mens de hentes, så stregerne står tomme et øjeblik.
  answerTopics: BookAnswers['topics'];
}) {
  const { t } = useI18n();
  const steps = journeySteps(book);
  const current = currentJourneyStep(book);
  const currentIndex = book.progress.stage === 'ready' ? steps.length : current ? steps.indexOf(current) : -1;
  const stage = book.progress.stage;
  // Vi lægger kapitlerne eller skriver kapitel 1 til smagsprøven.
  const drafting = stage === 'outline' || (stage === 'sample' && book.progress.actor === 'storvify');
  // Vi læser svarene og samler navne, steder og årstal.
  const extracting = stage === 'facts' && book.progress.actor === 'storvify';

  return (
    <View className="mt-5">
      {steps.map((step, index) => {
        const state: StageState = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming';
        const last = index === steps.length - 1;
        return (
          <View key={step} className="flex-row gap-3">
            {/* Prikken og stregen ned til næste trin. */}
            <View className="w-7 items-center">
              <StageMark
                state={state}
                locked={(step === 'review' || step === 'voicing') && currentIndex < steps.indexOf('review')}
                working={
                  state === 'current' &&
                  ((step === 'facts' && extracting) ||
                    (step === 'sample' && drafting) ||
                    (step === 'review' && stage === 'writing') ||
                    (step === 'voicing' && book.progress.actor !== 'user'))
                }
              />
              {last ? null : <View className={`w-1 flex-1 ${index < currentIndex ? 'bg-primary' : 'bg-base-300'}`} />}
            </View>
            {/* Det aktuelle trin står i et kort, så man kan se, hvor man er. */}
            <View
              accessibilityLabel={`${t(`journey.step.${step}`)}, ${t(`journey.state.${state}`)}`}
              className={`flex-1 ${last ? '' : 'mb-4'} ${state === 'current' ? 'rounded-box bg-base-200 p-4' : 'pl-1 pt-0.5'}`}
            >
              <View className="flex-row items-start justify-between gap-3">
                <Text
                  variant="body"
                  muted={state === 'upcoming'}
                  className={state === 'current' ? 'flex-1 font-sans-bold' : state === 'done' ? 'flex-1 font-sans-medium' : 'flex-1'}
                >
                  {t(`journey.step.${step}`)}
                </Text>
                {state === 'current' ? (
                  <View className="rounded-full bg-primary px-2.5 py-0.5">
                    <Text variant="bodySm" className="font-sans-bold text-primary-content">
                      {t('journey.state.current')}
                    </Text>
                  </View>
                ) : null}
              </View>
              {/* Efter købet siger trinnets boks det samme bedre. */}
              {state === 'upcoming' || (state === 'current' && (step === 'review' || step === 'voicing')) ? null : (
                <Text variant="bodySm" muted className="mt-0.5">
                  {t(
                    step === 'sample' && state === 'current' && drafting
                      ? 'journey.drafting'
                      : step === 'facts' && state === 'current' && extracting
                        ? 'journey.extracting'
                        : `journey.${step}`,
                  )}
                </Text>
              )}
              {step === 'review' && stage === 'writing' && book.chapters.total > 0 ? (
                <WritingProgress done={book.chapters.done} total={book.chapters.total} />
              ) : null}
              {step === 'review' && stage === 'review' ? <Written /> : null}
              {step === 'voicing' && stage === 'voicing' ? <VoicingProgress book={book} /> : null}
              {step === 'facts' && state === 'current' && extracting ? <FactsProgress book={book} /> : null}
              {step === 'sample' && state === 'current' && drafting ? <SampleProgress book={book} /> : null}
              {step === 'interview' && state === 'current' && topics.length > 0 ? (
                <View className="mt-3 rounded-box border border-base-300 bg-base-100 px-4 py-1">
                  {topics.map((topic, i) => {
                    const status = topic.key === nextKey ? 'next' : topic.status;
                    const told = answerTopics.find((a) => a.key === topic.key)?.answers ?? [];
                    const answered = answeredQuestions(told, mainCount(topic));
                    return (
                      // Hele rækken åbner interviewet på emnet, så man selv kan
                      // vælge, hvor man begynder.
                      <Pressable
                        key={topic.key}
                        accessibilityRole="link"
                        onPress={() => router.push(`${bookPath(book, 'interview')}?topic=${topic.key}` as Href)}
                        className={`min-h-11 flex-row items-center gap-3 py-2.5 active:opacity-70 ${i < topics.length - 1 ? 'border-b border-base-300' : ''}`}
                      >
                        {/* Fluebenet kommer først, når emnets tre spørgsmål er besvaret. */}
                        <TopicMark status={status === 'done' && answered < TOPIC_QUESTIONS ? 'started' : status} />
                        <Text
                          variant="body"
                          className={`flex-1 text-[16px] leading-[22px] ${status === 'todo' || status === 'done' ? '' : 'font-sans-bold'}`}
                        >
                          {topic.title}
                        </Text>
                        {status === 'done' ? (
                          <TopicBar n={i + 1} answered={answered} />
                        ) : status !== 'todo' ? (
                          <Text variant="bodySm" muted>
                            {t(`story.topic.${status}`)}
                          </Text>
                        ) : null}
                        <Icon name="chevronRight" size={16} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              {step === 'interview' && state === 'current' && editable && !(enough && full) ? (
                <PillLink
                  onCard
                  icon={enough ? 'plus' : 'pencil'}
                  label={t(enough ? 'story.addTopic' : 'story.editTopics')}
                  onPress={() => router.push(bookPath(book, 'topics') as Href)}
                />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// Resten af bogen er låst, indtil den er købt, så de to sidste trin har en lås.
function StageMark({ state, working, locked }: { state: StageState; working: boolean; locked: boolean }) {
  const { colors } = useTheme();
  if (state === 'done') {
    return (
      <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={16} color={colors.primaryContent} />
      </View>
    );
  }
  // Mens Storvify arbejder, løber en bue rundt om prikken, og prikken pulserer.
  if (state === 'current') {
    return (
      <View
        className={`h-7 w-7 items-center justify-center rounded-full border-2 bg-base-100 ${working ? 'border-primary/25' : 'border-primary'}`}
      >
        {working ? <WorkingArc /> : null}
        {working ? <NowDot size={10} /> : <View className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </View>
    );
  }
  if (locked) {
    return (
      <View className="h-7 w-7 items-center justify-center rounded-full border-2 border-base-300 bg-base-100">
        <Icon name="lock" size={14} />
      </View>
    );
  }
  return <View className="h-7 w-7 rounded-full border-2 border-base-300 bg-base-100" />;
}

// Emnets mærke i listen (TopicMark i apps/app): flueben for et færdigt emne,
// en prik for det, man er på eller fortsætter med, ellers en tom ring.
function TopicMark({ status }: { status: TopicStatus | 'next' | 'started' }) {
  const { colors } = useTheme();
  if (status === 'done') {
    return (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={14} color={colors.primaryContent} />
      </View>
    );
  }
  if (status === 'active' || status === 'started' || status === 'next') {
    return (
      <View className="h-6 w-6 items-center justify-center rounded-full border-2 border-primary">
        <View className="h-2 w-2 rounded-full bg-primary" />
      </View>
    );
  }
  return <View className="h-6 w-6 rounded-full border border-base-300 bg-base-100" />;
}

// Tre små streger for emnets tre spørgsmål (TopicBar i apps/app).
function TopicBar({ n, answered }: { n: number; answered: number }) {
  const { t } = useI18n();
  const done = Math.min(answered, TOPIC_QUESTIONS);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('topicBar.label', { n, done, total: TOPIC_QUESTIONS })}
      className="flex-row items-center gap-1"
    >
      {Array.from({ length: TOPIC_QUESTIONS }, (_, i) => (
        <View key={i} className={`h-1.5 w-4 rounded-full ${i < done ? 'bg-primary' : 'bg-base-content/15'}`} />
      ))}
    </View>
  );
}

// Kapitlerne lægges på ca. 20 sek., og kapitel 1 skrives på ca. 2 min. (målt
// 26. nov. 2026). Mens kapitel 1 skrives, regnes fra, hvornår forslaget blev
// valgt, plus tiden til forslagene, så linjen fortsætter.
const OUTLINE_SECONDS = 20;
const SAMPLE_SECONDS = 150;

// Mens vi lægger kapitlerne og skriver kapitel 1. Bogen hentes igen hvert 5.
// sekund (useBook).
function SampleProgress({ book }: { book: Book }) {
  const { t } = useI18n();
  const { data } = useBookOutline(book.id);
  if (!data?.startedAt) return null;
  const writing = book.progress.stage === 'sample';
  const start = new Date(Date.parse(data.startedAt) - (writing ? OUTLINE_SECONDS * 1000 : 0)).toISOString();
  return (
    <View className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <WaitingProgress
        key={start}
        steps={[
          { label: t('sample.step.outline'), from: 0 },
          { label: t('sample.step.chapter'), from: 0 },
        ]}
        current={writing ? 1 : 0}
        startedAt={start}
        expectedSeconds={SAMPLE_SECONDS}
      />
    </View>
  );
}

// Udtrækket tager ca. 9 sek. pr. side (målt 30. nov. 2026).
const FACTS_SECONDS_PER_PAGE = 9;

// Mens vi læser svarene. Fakta hentes igen hvert 3. sekund (useBookFacts),
// indtil listen er klar. Så hentes bogen igen, så trinnet skifter til
// brugerens tur, eller de markerede svar vises (volapyk-tjekket).
function FactsProgress({ book }: { book: Book }) {
  const { t } = useI18n();
  // Adressens id (bogens kode), ikke book.id: skærmen har bogen i cachen
  // under det, så det er den nøgle, der skal genhentes, når fakta er klar.
  const { id } = useLocalSearchParams<{ id: string }>();
  const facts = useBookFacts(id);
  const queryClient = useQueryClient();
  const status = facts.data?.status;
  useEffect(() => {
    if (status !== undefined && status !== 'extracting')
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [status, id, queryClient]);
  if (!facts.data) return null;
  return (
    <View className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <WaitingProgress
        steps={[
          { label: t('facts.step.read'), from: 0 },
          { label: t('facts.step.check'), from: 65 },
          { label: t('facts.step.ready'), from: 90 },
        ]}
        startedAt={facts.data.startedAt}
        expectedSeconds={bookPages(book.templateId, book.extraPages) * FACTS_SECONDS_PER_PAGE}
      />
    </View>
  );
}

// Skrivningen kan måles: ét kapitel ad gangen.
function WritingProgress({ done, total }: { done: number; total: number }) {
  const { t } = useI18n();
  const label = t('journey.writingLabel', { done, total });
  return (
    <View className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <Text variant="body" accessibilityLiveRegion="polite" className="font-sans-bold">
        {done < total ? t('journey.writingProgress', { current: done + 1, total }) : t('journey.writingChecking')}
      </Text>
      <View className="mt-3">
        <ProgressBar percent={total > 0 ? Math.round((done / total) * 100) : 0} accessibilityLabel={label} />
      </View>
      <Text variant="bodySm" muted className="mt-2">
        {label}
      </Text>
    </View>
  );
}

// Bogen er skrevet og venter på gennemlæsningen (webbens Written):
// boksen siger, at skrivningen er færdig, og at det er ens tur.
function Written() {
  const { t } = useI18n();
  return (
    <View accessibilityLiveRegion="polite" className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <Text variant="body" className="font-sans-bold">{t('journey.written')}</Text>
      <Text variant="bodySm" muted className="mt-0.5">{t('journey.writtenLead')}</Text>
    </View>
  );
}

// Mens bogen læses op: stemmen og hvor mange kapitler, der er læst op. Når
// alle har lyd, hentes bogen igen, så trinnet skifter til ready.
function VoicingProgress({ book }: { book: Book }) {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const audio = useBookAudio(id);
  const queryClient = useQueryClient();
  const chapters = audio.data?.chapters ?? [];
  const done = chapters.filter((chapter) => chapter.status === 'ready').length;
  const total = chapters.length;
  const allReady = total > 0 && done === total;
  useEffect(() => {
    if (allReady) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [allReady, id, queryClient]);

  if (!audio.data) return null;
  const delayed = chapters.some((chapter) => chapter.status === 'failed' && !chapter.blocked);
  const label = t('voicing.progress', { done, total });
  return (
    <>
      <View className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
        <Text variant="body" accessibilityLiveRegion="polite" className="font-sans-bold">
          {t(`voicing.title.${audio.data.voice}`)}
        </Text>
        <View className="mt-3">
          <ProgressBar percent={total > 0 ? Math.round((done / total) * 100) : 0} accessibilityLabel={label} />
        </View>
        <Text variant="bodySm" muted className="mt-2">
          {label}
        </Text>
        {delayed ? (
          <Text variant="bodySm" muted className="mt-0.5">
            {t('voicing.delayed')}
          </Text>
        ) : null}
      </View>
      {chapters.map((chapter) =>
        chapter.blocked ? (
          // Nøglen skifter, når forslaget kommer, så felterne får det.
          <BlockedAudioCard
            key={`${chapter.chapterId}-${chapter.blocked.state}`}
            bookId={id}
            chapter={chapter}
            blocked={chapter.blocked}
          />
        ) : null,
      )}
      <PillLink onCard icon="book" label={t('voicing.read')} onPress={() => router.push(bookPath(book, 'review') as Href)} />
    </>
  );
}
