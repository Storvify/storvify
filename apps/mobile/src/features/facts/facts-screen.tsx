import { useApproveFacts, useBook, useBookFacts, useBookStory, useStartFacts } from '@storvify/api-client';
import { bookPath, inDoubt, isCheckedKind, type Fact } from '@storvify/shared';
import { Redirect } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { BackTo } from '../answers/back-to';
import { HelpButton, HelpSheet, useGuide } from '../answers/help-sheet';
import { DoubtCard } from './doubt-card';
import { Timeline } from './timeline';
import { Understood } from './understood';
import { usePageGutter } from '../../lib/tablet';

/**
 * Faktatjekket (webbens pages/book/facts.tsx på mobilbredde): tidslinjen, det
 * vi er i tvivl om, ét ad gangen, og alt det, vi har forstået, som kan
 * rettes. "Det passer" kan først trykkes, når tvivlen er afgjort.
 */
export function FactsScreen({ id }: { id: string }) {
  const { t } = useI18n();
  const { isPending, error } = useBook(id);
  const facts = useBookFacts(id);
  const review = facts.data?.status === 'review';
  const guide = useGuide('storvify.factsGuideSeen', review);

  if (isPending || facts.isPending) return <Loading />;
  if (error || facts.error) return <Redirect href="/" />;
  const { status } = facts.data;
  // Fakta kan ligge i cachen fra ventetiden i overblikket, så de hentes først.
  if (status === 'extracting' && facts.isFetching) return <Loading />;
  // Godkendt, ikke begyndt, eller vi læser stadig svarene: det står i overblikket.
  if (status !== 'review' && status !== 'failed') return <BackTo href={bookPath(id, 'story')} />;

  return (
    // På iOS flytter ScrollView selv feltet fri af tastaturet (automaticallyAdjustKeyboardInsets).
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} className="flex-1 bg-base-100">
      <Header
        title={t('facts.pageTitle')}
        backLabel={t('book.toOverview')}
        right={review ? <HelpButton label={t('factsGuide.open')} onPress={guide.show} /> : null}
      />
      {review ? <Review id={id} facts={facts.data.facts} /> : <Failed id={id} />}
      {review && guide.open ? <FactsGuide onClose={guide.close} /> : null}
    </KeyboardAvoidingView>
  );
}

// Når starten lykkes, bliver status "extracting", og skærmen går selv til overblikket.
function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const start = useStartFacts(id);
  const gutter = usePageGutter();
  return (
    <ScrollView contentContainerClassName="gap-3 px-4 pb-8 pt-4" contentContainerStyle={gutter}>
      <Text variant="h1" accessibilityRole="header">
        {t('facts.failed')}
      </Text>
      <Text muted>{t('facts.failedLead')}</Text>
      {start.isError ? <ErrorToast message={t('facts.startError')} /> : null}
      <Button label={t('facts.retry')} loading={start.isPending} onPress={() => start.mutate()} className="mt-4" />
    </ScrollView>
  );
}

function Review({ id, facts }: { id: string; facts: Fact[] }) {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const approve = useApproveFacts(id);
  const story = useBookStory(id, locale);
  const titles = new Map(story.data?.topics.map((topic) => [topic.key, topic.title]) ?? []);

  // Begivenheder og citater bruges i bogen, men tjekkes ikke her.
  const shown = facts.filter((fact) => isCheckedKind(fact.kind));
  const open = shown.filter(inDoubt);
  // Alt, der var i tvivl, også det brugeren har afgjort, så tælleren går frem.
  const total = shown.filter((fact) => !fact.supported || fact.alternatives.length > 0).length;
  const current = open[0];
  const at = total - open.length + (current ? 1 : 0);

  return (
    <>
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-8 px-4 pb-8 pt-4"
        contentContainerStyle={gutter}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <Timeline facts={shown} />
        <View>
          <View className="mb-3 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Text accessibilityRole="header" className="font-sans-bold">
              {t('facts.doubtTitle')}
            </Text>
            {/* Tælleren og stregerne står kun, når der er mere end én ting. */}
            {total > 1 ? (
              <View className="flex-row items-center gap-3">
                {current ? (
                  <Text variant="bodySm" muted>
                    {t('facts.doubtCount', { n: String(at), total: String(total) })}
                  </Text>
                ) : null}
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  className="flex-row flex-wrap gap-1.5"
                >
                  {Array.from({ length: total }, (_, i) => (
                    <View key={i} className={`h-1.5 w-4 rounded-full ${i < at ? 'bg-primary' : 'bg-base-300'}`} />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
          {current ? (
            <DoubtCard key={current.id} id={id} fact={current} titles={titles} />
          ) : (
            <DoneCard none={total === 0} />
          )}
        </View>
        <Understood id={id} facts={shown.filter((fact) => !inDoubt(fact))} />
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(16, insets.bottom), ...gutter }}
        className="gap-2.5 border-t border-base-300 bg-base-100 px-4 pt-3"
      >
        {approve.isError ? <ErrorToast message={t('facts.approveError')} /> : null}
        {/* Efter godkendelsen er status "approved", og skærmen går selv videre. */}
        <Button
          label={t('facts.approve')}
          loading={approve.isPending}
          disabled={open.length > 0}
          onPress={() => approve.mutate()}
        />
        <Text variant="bodySm" muted className="text-center">
          {t(open.length > 0 ? 'facts.approveNoteDoubts' : 'facts.approveNote')}
        </Text>
      </View>
    </>
  );
}

// none: der var intet at være i tvivl om fra starten.
function DoneCard({ none }: { none: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      className="items-start gap-3 rounded-box border border-base-300 bg-base-200 p-5"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={20} color={colors.primaryContent} />
      </View>
      <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
        {t(none ? 'facts.noneTitle' : 'facts.doneTitle')}
      </Text>
      <Text muted>{t(none ? 'facts.noneLead' : 'facts.doneLead')}</Text>
    </View>
  );
}

function FactsGuide({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <HelpSheet
      title={t('factsGuide.title')}
      onClose={onClose}
      items={[
        {
          key: 'timeline',
          icon: (
            <View className="h-7 w-10 flex-row items-center">
              <View className="h-2.5 w-2.5 rounded-full bg-primary" />
              <View className="h-0.5 flex-1 bg-base-300" />
              <View className="h-3 w-3 rounded-full bg-secondary" />
            </View>
          ),
          title: t('factsGuide.timeline.title'),
          text: t('factsGuide.timeline.text'),
        },
        {
          key: 'doubt',
          icon: (
            <View className="rounded-full bg-secondary/20 px-3 py-0.5">
              <Text variant="bodySm" className="font-sans-bold">
                ?
              </Text>
            </View>
          ),
          title: t('factsGuide.doubt.title'),
          text: t('factsGuide.doubt.text'),
        },
        {
          key: 'check',
          icon: (
            <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
              <Icon name="check" size={16} color={colors.primaryContent} />
            </View>
          ),
          title: t('factsGuide.check.title'),
          text: t('factsGuide.check.text'),
        },
      ]}
    />
  );
}
