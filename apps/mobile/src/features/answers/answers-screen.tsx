import { useBook, useBookAnswers, useBookStory, useStartFacts } from '@storvify/api-client';
import {
  BOOK_ENOUGH_SHARE,
  bookPath,
  bookTotals,
  countWords,
  hasContent,
  topicEnoughMinutes,
  topicMinutes,
  type BookAnswers,
} from '@storvify/shared';
import { Redirect, router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { ProgressBar } from '../../components/ui/progress-bar';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { TopicRing } from '../interview/topic-progress';
import { BackTo } from './back-to';
import { HelpButton, HelpSheet, useGuide } from './help-sheet';
import { usePageGutter } from '../../lib/tablet';

type Topic = BookAnswers['topics'][number];

/**
 * "Dine svar" (webbens pages/book/answers.tsx på mobilbredde): ét kort pr.
 * emne, bogens kort bag procenten i toppen, og "Saml min bog", når der er
 * nok. Svarene kan rettes, mens bogen er i interviewet; derefter vises de kun.
 */
export function AnswersScreen({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);
  const story = useBookStory(id, locale);
  const start = useStartFacts(id);
  const [bookOpen, setBookOpen] = useState(false);
  // Startede bogen fra arket, går man først videre, når arket er lukket.
  const started = useRef(false);
  const editable = answers.data?.editable ?? false;
  const guide = useGuide('storvify.answersGuideSeen', editable && !book?.flow.includes('memories'));

  if (isPending || answers.isPending || story.isPending) return <Loading />;
  if (error || answers.error || story.error) return <Redirect href="/" />;
  // Fortæl frit har ingen emner; minderne har deres egen skærm.
  if (book.flow.includes('memories')) return <BackTo href={bookPath(id, 'memories')} />;

  const { topics } = answers.data;
  const totals = bookTotals(book, topics, story.data.topics);
  const { filled, told, percent, enough } = totals;
  const allTold = topics.length > 0 && told === topics.length;
  const next = topics.find((_, i) => !filled[i]);
  const goal = topicEnoughMinutes(book.templateId, topics.length, book.extraPages);
  const toStory = () => router.dismissTo(bookPath(id, 'story') as Href);

  const card = (onStarted: () => void) => (
    <BookCard
      totals={totals}
      topics={topics.length}
      editable={editable}
      tip={t(enough ? 'answers.gatherNote' : allTold ? 'answers.gatherMore' : 'answers.gatherLocked')}
      pending={start.isPending}
      failed={start.isError}
      onGather={() => start.mutateAsync().then(onStarted, () => undefined)}
    />
  );

  return (
    <View className="flex-1 bg-base-100">
      <Header
        title={t('answers.title')}
        backLabel={t(book.progress.stage === 'ready' ? 'book.toBook' : 'book.toOverview')}
        right={
          <View className="flex-row items-center gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('answers.book')}: ${t('answers.fill', { percent })}`}
              onPress={() => setBookOpen(true)}
              hitSlop={8}
              className={`h-10 items-center justify-center rounded-full bg-primary px-3.5 active:opacity-80 ${editable ? '' : 'mr-2'}`}
            >
              <Text variant="bodySm" className="font-sans-bold text-primary-content">
                {t('progress.percent', { percent })}
              </Text>
            </Pressable>
            {editable ? <HelpButton label={t('answersGuide.open')} onPress={guide.show} /> : null}
          </View>
        }
      />
      <ScrollView
        contentContainerClassName="gap-3 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32, ...gutter }}
      >
        {/* Forklaringen står i guiden, så længe svarene kan rettes. */}
        {!editable ? (
          <Text muted className="mb-3">
            {t('answers.leadLocked')}
          </Text>
        ) : null}
        {topics.map((topic) => (
          <TopicCard
            key={topic.key}
            id={id}
            topic={topic}
            n={topics.indexOf(topic) + 1}
            goal={goal}
            editable={editable}
            followUps={(story.data.topics.find((item) => item.key === topic.key)?.followUps.length ?? 0) > 0}
          />
        ))}

        {/* Bogens kort står her, når der er nok, så "Saml min bog" kan ses. */}
        {enough ? <View className="mt-5">{card(toStory)}</View> : null}

        {/* Næste tomme emne, eller runde 2, når alle emner har et svar. */}
        {editable && (next || allTold) ? (
          <View className="mt-2 rounded-box border border-base-300 p-5">
            <Text accessibilityRole="header" className="font-sans-bold">
              {t('answers.moreTitle')}
            </Text>
            <Text className="mt-1">
              {next ? `${t('answers.nextTopic')} ` : t('answers.moreAll')}
              {next ? <Text className="font-sans-bold">{next.title}</Text> : null}
            </Text>
            <Button
              variant="soft"
              icon="mic"
              label={t(next ? 'answers.continue' : 'answers.tellMore')}
              onPress={() =>
                router.push(`${bookPath(id, 'interview')}?${next ? `topic=${next.key}` : 'more=1'}` as Href)
              }
              className="mt-4"
            />
          </View>
        ) : null}
      </ScrollView>

      {editable && guide.open ? <AnswersGuide onClose={guide.close} /> : null}
      {bookOpen ? (
        <Sheet
          onClose={() => {
            setBookOpen(false);
            if (started.current) toStory();
          }}
          header={
            <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
              {t('answers.book')}
            </Text>
          }
        >
          {(close) => (
            <ScrollView className="shrink" contentContainerClassName="px-4 pb-6 pt-5">
              {card(() => {
                started.current = true;
                close();
              })}
            </ScrollView>
          )}
        </Sheet>
      ) : null}
    </View>
  );
}

// Hvor fuld bogen er, bogens tal og "Saml min bog", der først kan trykkes, når
// der er nok. Teksten over knappen siger, hvad der skal til.
function BookCard({
  totals,
  topics,
  editable,
  tip,
  pending,
  failed,
  onGather,
}: {
  totals: ReturnType<typeof bookTotals>;
  topics: number;
  editable: boolean;
  tip: string;
  pending: boolean;
  failed: boolean;
  onGather: () => void;
}) {
  const { t, locale } = useI18n();
  const { percent, told, questions, questionsTotal, words, minutes, enough } = totals;
  const stats = [
    [t('answers.statTopics'), t('answers.topicsValue', { done: told, total: topics })],
    [t('answers.statQuestions'), t('answers.topicsValue', { done: questions, total: questionsTotal })],
    [t('answers.statWords'), words.toLocaleString(locale)],
    [t('answers.statTold'), t('answers.minutes', { count: minutes })],
  ];
  return (
    <View className="rounded-box border border-base-300 bg-base-200 p-5">
      <View className="mb-3.5 flex-row flex-wrap items-baseline gap-x-2">
        <Text variant="h1" className="font-sans-bold">
          {t('progress.percent', { percent })}
        </Text>
        <Text variant="bodySm" muted>
          {t('story.ofFullBook')}
        </Text>
      </View>
      <ProgressBar
        percent={percent}
        mark={BOOK_ENOUGH_SHARE}
        markLabel={t('answers.mark')}
        accessibilityLabel={t('answers.fillLabel', { percent, mark: BOOK_ENOUGH_SHARE * 100 })}
      />
      <View className="mt-3 flex-row flex-wrap gap-2">
        {stats.map(([label, value]) => (
          <View key={label} accessible className="min-w-[45%] flex-1 rounded-input bg-base-100 px-3 py-2">
            <Text variant="bodySm" muted>
              {label}
            </Text>
            <Text className="font-sans-bold">{value}</Text>
          </View>
        ))}
      </View>
      {editable ? (
        <View className="mt-4 gap-3">
          <Text muted>{tip}</Text>
          {failed ? <ErrorToast message={t('facts.startError')} /> : null}
          <Button label={t('answers.gather')} loading={pending} disabled={!enough} onPress={onGather} />
        </View>
      ) : null}
    </View>
  );
}

// Ét emne: et fortalt emne som et kort med ring, uddrag og "Se og ret", og et
// emne, der ikke er begyndt, som en hvid kasse, der åbner interviewet på det.
function TopicCard({
  id,
  topic,
  n,
  goal,
  editable,
  followUps,
}: {
  id: string;
  topic: Topic;
  n: number;
  goal: number;
  editable: boolean;
  // Emnet har supplerende spørgsmål, som venter inde bag "Se og ret".
  followUps: boolean;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();

  if (!topic.answers.some((answer) => hasContent(answer) || answer.failed)) {
    return (
      <Pressable
        accessible
        accessibilityRole={editable ? 'button' : undefined}
        accessibilityLabel={`${topic.title}, ${t('answers.empty')}`}
        accessibilityHint={editable ? t('answers.tell') : undefined}
        disabled={!editable}
        onPress={() => router.push(`${bookPath(id, 'interview')}?topic=${topic.key}` as Href)}
        className="flex-row items-center gap-3 rounded-box border border-base-300 bg-base-100 p-4 active:bg-base-200"
      >
        <View className="h-7 w-7 rounded-full border-[2.5px] border-base-300" />
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold">{topic.title}</Text>
          <Text variant="bodySm" muted>
            {t('answers.empty')}
          </Text>
        </View>
        {editable ? <Icon name="chevronRight" size={20} /> : null}
      </Pressable>
    );
  }

  const text = topic.answers.map((answer) => answer.text ?? '').join(' ').trim();
  const minutes = topicMinutes(topic.answers);
  // Ringen viser, hvor meget der er fortalt, så kun en fejl står som tekst.
  // Skærmlæseren får det hele.
  const problem = topic.answers.some((answer) => answer.failed)
    ? t('answers.failedShort')
    : topic.answers.some((answer) => answer.unclear)
      ? t('answers.unclearShort')
      : null;
  const transcribing = topic.answers.some((answer) => answer.text === null && !answer.failed);
  const status =
    problem ??
    (transcribing
      ? t('answers.transcribing')
      : minutes >= goal
        ? t('answers.ringEnough', { n })
        : t('answers.words', { count: countWords(text) }));
  const waiting = editable && followUps;
  const action = t(editable ? 'answers.open' : 'answers.view');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[topic.title, status, waiting ? t('answers.followUpsWaiting') : null]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={action}
      onPress={() => router.push(bookPath(id, 'answers', topic.key) as Href)}
      className="rounded-box border border-base-300 bg-base-200 p-4 active:opacity-80"
    >
      <View className="flex-row items-start gap-3">
        <TopicRing minutes={minutes} goal={goal} />
        <Text className="min-w-0 flex-1 font-sans-bold">{topic.title}</Text>
      </View>
      {problem ? (
        <Text variant="bodySm" className="mt-1.5 text-error">
          {problem}
        </Text>
      ) : null}
      {text ? (
        <Text variant="bodySm" muted numberOfLines={2} className="mt-2">
          {text}
        </Text>
      ) : null}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        {waiting ? (
          <View className="flex-row items-center gap-2 rounded-full bg-accent/15 px-3 py-1">
            <Icon name="message" size={16} color={colors.accent} />
            <Text variant="bodySm" className="font-sans-medium">
              {t('answers.followUpsShort')}
            </Text>
          </View>
        ) : null}
        <View className="ml-auto flex-row items-center gap-1">
          <Text variant="bodySm" className="font-sans-medium">
            {action}
          </Text>
          <Icon name="chevronRight" size={16} />
        </View>
      </View>
    </Pressable>
  );
}

function AnswersGuide({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <HelpSheet
      title={t('answersGuide.title')}
      onClose={onClose}
      items={[
        {
          key: 'topics',
          icon: <TopicRing minutes={1} goal={3} />,
          title: t('answersGuide.topics.title'),
          text: t('answersGuide.topics.text'),
        },
        {
          key: 'followUps',
          icon: (
            <View className="h-8 w-8 items-center justify-center rounded-full bg-accent/15">
              <Icon name="message" size={16} color={colors.accent} />
            </View>
          ),
          title: t('answersGuide.followUps.title'),
          text: t('answersGuide.followUps.text'),
        },
        {
          key: 'book',
          icon: (
            <View className="h-6 w-9 justify-center rounded-md bg-primary px-1.5">
              <View className="h-1 w-full rounded-full bg-primary-content/30">
                <View className="h-full w-1/3 rounded-full bg-primary-content" />
              </View>
            </View>
          ),
          title: t('answersGuide.book.title'),
          text: t('answersGuide.book.text'),
        },
      ]}
    />
  );
}
