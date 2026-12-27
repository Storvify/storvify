import {
  useBook,
  useBookAnswers,
  useBookLiveUpdates,
  useBookOutline,
  useBookStory,
  useStartFacts,
} from '@storvify/api-client';
import {
  answersEditable,
  BOOK_ENOUGH_SHARE,
  bookPath,
  BookTemplateIdSchema,
  bookTotals,
  type Book,
  type BookAnswers,
} from '@storvify/shared';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookCover } from '../../../../components/book/book-cover';
import { BookScene } from '../../../../components/book/book-scene';
import { Journey, nextStep, PillLink, type NextStep } from '../../../../components/book/journey';
import { StoryGuide } from '../../../../components/book/story-guide';
import { Icon, type IconName } from '../../../../components/icons';
import { Button } from '../../../../components/ui/button';
import { Header } from '../../../../components/ui/header';
import { Loading } from '../../../../components/ui/loading';
import { ProgressBar } from '../../../../components/ui/progress-bar';
import { Text } from '../../../../components/ui/text';
import { ErrorToast } from '../../../../components/ui/toast';
import { PaidSheet } from '../../../../features/sample/paid-sheet';
import { useI18n } from '../../../../i18n/i18n';
import { usePageGutter } from '../../../../lib/tablet';

// Bogens overblik efter opsætningen (storyflowet, docs/STORY_FLOW.md), som
// pages/book/story.tsx i apps/app på mobilbredde: bogens kort eller omslag,
// bogens rejse med interviewets emner i det aktuelle trin, og knappen videre
// fast i bunden.
export default function Story() {
  // paid=1: lige købt; takken står oven på overblikket.
  const { id, paid } = useLocalSearchParams<{ id: string; paid?: string }>();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);
  // Svarene giver, hvor meget der er fortalt under hvert emne (stregerne i rejsen).
  const answers = useBookAnswers(id, locale);
  // Procenten og stregerne følger med, når der kommer indhold ind et andet sted fra.
  useBookLiveUpdates(id);
  const [guide, setGuide] = useState(false);

  // Venter man her, mens vi samler fakta eller skriver kapitel 1, går man
  // selv videre til faktatjekket eller smagsprøven, når den er klar. Åbner
  // man bogen senere, bliver man her.
  const stage = book?.progress.stage;
  const actor = book?.progress.actor;
  const [waitedFor, setWaitedFor] = useState<'facts' | 'sample' | null>(null);
  // Kapitlerne lægges, før kapitel 1 skrives; det er samme ventetid.
  const waiting =
    stage === 'outline' ? 'sample' : (stage === 'facts' || stage === 'sample') && actor === 'storvify' ? stage : null;
  if (waiting && waiting !== waitedFor) setWaitedFor(waiting);
  useEffect(() => {
    if (stage !== 'facts' && stage !== 'sample') return;
    if (actor !== 'storvify' && waitedFor === stage && book) router.replace(bookPath(book, stage) as Href);
  }, [stage, actor, waitedFor, book]);

  if (isPending || story.isPending) return <Loading />;
  if (error || story.error) return <Redirect href="/" />;
  // Fortæl frit har ingen emner; mens der fortælles, hører bogen til sine
  // minder. En færdig bog viser ikke sin konstruktion igen.
  if (book.setupStep || book.progress.stage === 'memories' || book.progress.stage === 'ready') {
    return <Redirect href={bookPath(id) as Href} />;
  }

  const { topics, answerCount } = story.data;
  const done = topics.filter((topic) => topic.status === 'done').length;
  // Bogens tal, de samme som i "Dine svar". De kommer fra svarene.
  const totals = answers.data ? bookTotals(book, answers.data.topics, topics) : null;
  const templateId = BookTemplateIdSchema.safeParse(book.templateId).data;
  // Bogtypen står over titlen, medmindre bogen stadig hedder det samme som typen.
  const typeName = templateId ? t(`bookType.${templateId}.title`) : null;
  const showType = typeName !== null && typeName !== book.title;
  // Knappen hører til interviewet. Bagefter viser skærmen kun rejsen.
  const telling = book.progress.stage === 'interview';
  const writingSample = book.progress.stage === 'sample' && book.progress.actor === 'storvify';
  // Vi lægger kapitlerne og skriver kapitel 1.
  const drafting = book.progress.stage === 'outline' || writingSample;
  // Vi læser svarene og samler fakta (story bible).
  const extracting = book.progress.stage === 'facts' && book.progress.actor === 'storvify';
  // Mens vi arbejder, står scenen med bogen i kortets sted.
  const scene = extracting || drafting || book.progress.stage === 'writing';
  // Der er fortalt nok til en bog: næste skridt er at gøre klar til bogen.
  const ready = telling && story.data.enough;
  // Det emne, interviewet fortsætter med: det første uden svar.
  const nextTopic = telling ? topics.find((topic) => topic.status !== 'done') : undefined;
  // Alle emner har et svar, men der mangler lidt: runde 2 i interviewet.
  const needMore = telling && !ready && topics.length > 0 && done === topics.length;
  const next = telling ? null : nextStep(book);

  return (
    <View className="flex-1 bg-base-100">
      <Header
        title={t('story.title')}
        backLabel={t('nav.toLibrary')}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('storyGuide.open')}
            onPress={() => setGuide(true)}
            hitSlop={8}
            className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
          >
            <Icon name="help" size={20} />
          </Pressable>
        }
      />
      <ScrollView contentContainerClassName="gap-10 px-4 pb-8 pt-4" contentContainerStyle={gutter}>
        <View>
          {telling ? <UnclearNotice book={book} topics={answers.data?.topics ?? []} /> : null}
          {/* Mens vi arbejder, står scenen. Efter interviewet holder vi os til
              bogen: omslaget, uden procent og uden vej tilbage til svarene. */}
          {scene ? (
            <WritingScene id={id} fallback={topics.map((topic) => topic.title)} />
          ) : !telling ? (
            <>
              <BookCover title={book.title} cover={book.coverColor} />
              <BookStats chapters={book.chapters.total} totals={totals} />
            </>
          ) : (
            <View className="rounded-box border border-base-300 bg-base-200 p-5">
              {showType ? <Text variant="label" muted>{typeName}</Text> : null}
              <Text variant="h3" className={showType ? 'mt-1 font-sans-bold' : 'font-sans-bold'}>
                {book.title}
              </Text>
              {/* Hvor fuld bogen er, med mærket ved "nok til en bog". */}
              {totals ? (
                <View className="mt-4">
                  <View className="flex-row items-baseline gap-2">
                    <Text className="font-sans-bold text-[32px] leading-[36px]">
                      {t('progress.percent', { percent: totals.percent })}
                    </Text>
                    <Text variant="bodySm" muted>{t('story.ofFullBook')}</Text>
                  </View>
                  <View className="mt-3.5">
                    <ProgressBar
                      percent={totals.percent}
                      mark={BOOK_ENOUGH_SHARE}
                      markLabel={t('answers.mark')}
                      accessibilityLabel={t('answers.fillLabel', { percent: totals.percent, mark: BOOK_ENOUGH_SHARE * 100 })}
                    />
                  </View>
                </View>
              ) : null}
              {nextTopic || needMore ? (
                <View className="mt-2 border-t border-base-300 pt-4">
                  <Text variant="label" muted>{t(nextTopic ? 'story.nextTopic' : 'story.moreStep')}</Text>
                  <Text variant="lead" className="mt-1 font-sans-bold">
                    {nextTopic ? nextTopic.title : t('story.moreNeeded')}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Svarene kan kun ses under interviewet. */}
          {answerCount > 0 && telling ? (
            <Button
              variant="soft"
              icon={answersEditable(book) ? 'pencil' : undefined}
              label={t(answersEditable(book) ? 'story.editAnswers' : 'story.seeAnswers')}
              onPress={() => router.push(bookPath(book, 'answers') as Href)}
              className="mt-4"
            />
          ) : null}

          {drafting ? <DraftingFailed book={book} /> : null}
        </View>

        <View>
          <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-[22px] leading-[28px]">
            {t('journey.title')}
          </Text>
          <Journey
            book={book}
            topics={topics}
            nextKey={nextTopic?.key}
            editable={story.data.editable}
            enough={story.data.enough}
            full={story.data.full}
            answerTopics={answers.data?.topics ?? []}
          />
        </View>
      </ScrollView>

      {/* Knappen videre står fast nederst, så den kan nås fra hele rejsen:
          interviewet, eller det næste skridt bagefter. */}
      {telling || next ? (
        <View
          style={{ paddingBottom: Math.max(24, insets.bottom), ...gutter }}
          className="gap-2.5 border-t border-base-300 bg-base-100 px-4 pt-3"
        >
          {next ? (
            <NextStepButton step={next} />
          ) : (
            <>
              {answerCount === 0 ? (
                <Text variant="bodySm" muted className="text-center">{t('story.note')}</Text>
              ) : null}
              <StartButton id={id} answerCount={answerCount} ready={ready} more={needMore} />
            </>
          )}
        </View>
      ) : null}
      <StoryGuide open={guide} onClose={() => setGuide(false)} />
      {paid === '1' ? <PaidSheet id={id} onClose={() => router.setParams({ paid: undefined })} /> : null}
    </View>
  );
}

function StartButton({
  id,
  answerCount,
  ready,
  more,
}: {
  id: string;
  answerCount: number;
  ready: boolean;
  // Alle emner har et svar, men der er ikke nok endnu: knappen åbner runde 2.
  more: boolean;
}) {
  const { t } = useI18n();
  if (ready) return <StartFactsButton id={id} />;
  return (
    <Button
      label={t(more ? 'story.tellMore' : answerCount > 0 ? 'story.continue' : 'story.start')}
      onPress={() => router.push(`${bookPath(id, 'interview')}${more ? '?more=1' : ''}` as Href)}
    />
  );
}

// Når der er fortalt nok, starter knappen bogens story bible
// (docs/BOOK_PIPELINE.md, fase 2). Bogen skifter trin, og ventetiden står her.
function StartFactsButton({ id }: { id: string }) {
  const { t } = useI18n();
  const start = useStartFacts(id);
  return (
    <>
      {start.isError ? <ErrorToast message={t('facts.startError')} /> : null}
      <Button label={t('facts.start')} loading={start.isPending} onPress={() => start.mutate()} />
    </>
  );
}

function NextStepButton({ step }: { step: NextStep }) {
  const { t } = useI18n();
  return (
    <Button label={`${t('story.next')}: ${t(step.label)}`} onPress={() => router.push(step.to as Href)} />
  );
}

// Tal om bogen under omslaget, når interviewet er slut. Et tal vises kun, når
// der er noget at vise (kapitlerne fx først, når de er lagt).
function BookStats({ chapters, totals }: { chapters: number; totals: { told: number; minutes: number } | null }) {
  const { t } = useI18n();
  const stats = [
    chapters > 0 && { icon: 'list' as IconName, text: t('story.stats.chapters', { count: chapters }) },
    totals && totals.told > 0 && { icon: 'message' as IconName, text: t('story.stats.topics', { count: totals.told }) },
    totals && totals.minutes > 0 && { icon: 'mic' as IconName, text: t('story.stats.minutes', { minutes: totals.minutes }) },
  ].filter((stat) => !!stat);
  if (stats.length === 0) return null;
  return (
    <View className="mt-4 flex-row flex-wrap gap-2">
      {stats.map(({ icon, text }) => (
        <View key={text} className="flex-row items-center gap-1.5 rounded-full bg-base-200 px-3 py-1.5">
          <Icon name={icon} size={16} />
          <Text variant="bodySm">{text}</Text>
        </View>
      ))}
    </View>
  );
}

// Bogen er sendt tilbage fra faktatrinnet, fordi vi ikke kunne få en historie
// ud af nok af svarene (volapyk-tjekket). Beskeden står øverst, så længe et
// svar er markeret, og peger på Dine svar.
function UnclearNotice({ book, topics }: { book: Book; topics: BookAnswers['topics'] }) {
  const { t } = useI18n();
  if (!topics.some((topic) => topic.answers.some((answer) => answer.unclear))) return null;
  return (
    <View accessibilityLiveRegion="polite" className="mb-4 rounded-box border border-base-300 bg-base-200 p-5">
      <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-[20px] leading-[26px]">
        {t('unclear.title')}
      </Text>
      <Text variant="bodySm" muted className="mt-1.5">{t('unclear.lead')}</Text>
      <PillLink onCard chevron label={t('unclear.action')} onPress={() => router.push(bookPath(book, 'answers') as Href)} />
    </View>
  );
}

// Fejler dispositionen, mens vi lægger kapitlerne, kan den startes igen på
// /outline. Ellers står intet her.
function DraftingFailed({ book }: { book: Book }) {
  const { t } = useI18n();
  const outline = useBookOutline(book.id);
  if (outline.data?.status !== 'failed') return null;
  return (
    <View accessibilityLiveRegion="polite" className="mt-6 rounded-box border border-base-300 bg-base-200 p-5">
      <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-[20px] leading-[26px]">
        {t('drafting.failed')}
      </Text>
      <Text variant="bodySm" muted className="mt-1.5">{t('drafting.failedLead')}</Text>
      <PillLink onCard chevron label={t('outline.retry')} onPress={() => router.push(bookPath(book, 'outline') as Href)} />
    </View>
  );
}

// Mens kapitel 1 og bogen skrives: kapitlerne fra den valgte disposition
// glider ind i bogen. Indtil dispositionen er valgt, er det emnerne. Fejler
// dispositionen, står scenen ikke (DraftingFailed viser fejlen).
function WritingScene({ id, fallback }: { id: string; fallback: string[] }) {
  const { data } = useBookOutline(id);
  if (data?.status === 'failed') return null;
  const chosen = data?.chosen != null ? data.proposals[data.chosen] : undefined;
  return <BookScene chips={chosen?.chapters.map((chapter) => chapter.title) ?? fallback} />;
}
