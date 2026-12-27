import { useBook, useBookOutline, useChooseOutline, useRetryOutline } from '@storvify/api-client';
import { bookPath, currentStagePath, type OutlineProposal } from '@storvify/shared';
import { Redirect, router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSelectedBorder } from '../../components/setup/choice-card';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { Footer } from './parts';
import { usePageGutter } from '../../lib/tablet';

/**
 * Dispositionen (webbens pages/book/outline.tsx). Ventetiden står i
 * overblikket, så skærmen viser kun en fejl, der kan prøves igen, og de gamle
 * forslag for bøger fra før, der stadig venter på et valg.
 */
export function OutlineScreen({ id }: { id: string }) {
  const { t } = useI18n();
  const { data: book, isPending } = useBook(id);
  const outline = useBookOutline(id);

  if (isPending || outline.isPending) return <Loading />;
  // Kun uden data: et kald, der fejler undervejs, smider ikke brugeren ud.
  if (!book || !outline.data) return <Redirect href="/" />;
  const { status, proposals } = outline.data;
  // Intet at tage stilling til, eller brugeren har lige valgt eller prøvet igen.
  if (status !== 'failed' && status !== 'choosing') {
    return <BackTo path={currentStagePath(book) ?? bookPath(id)} />;
  }

  return (
    <View className="flex-1 bg-base-100">
      <Header title={book.title} backLabel={t('book.toOverview')} />
      {status === 'failed' ? <Failed id={id} /> : <Choose id={id} proposals={proposals} />}
    </View>
  );
}

// Går tilbage til overblikket, man kom fra, i stedet for at lægge et nyt oven på.
function BackTo({ path }: { path: string }) {
  useFocusEffect(useCallback(() => router.dismissTo(path as Href), [path]));
  return <Loading />;
}

function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const retry = useRetryOutline(id);
  const gutter = usePageGutter(768);
  return (
    <ScrollView contentContainerClassName="gap-3 px-4 pb-8 pt-4" contentContainerStyle={gutter}>
      <Text variant="h1" accessibilityRole="header">
        {t('outline.failed')}
      </Text>
      <Text variant="body" muted>
        {t('outline.failedLead')}
      </Text>
      {retry.isError && <ErrorToast message={t('outline.error')} />}
      <Button label={t('outline.retry')} loading={retry.isPending} onPress={() => retry.mutate()} className="mt-4" />
    </ScrollView>
  );
}

const GAP = 12;

function Choose({ id, proposals }: { id: string; proposals: OutlineProposal[] }) {
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const border = useSelectedBorder();
  const gutter = usePageGutter(768);
  const choose = useChooseOutline(id);
  const [selected, setSelected] = useState(0);
  const [summaries, setSummaries] = useState(false);
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const card = Math.round(Math.min(560, width * 0.86));

  // Det forslag, man har bladret hen til, er det valgte.
  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const nearest = Math.round(event.nativeEvent.contentOffset.x / (card + GAP));
    setSelected(Math.min(proposals.length - 1, Math.max(0, nearest)));
  }
  function show(index: number) {
    setSelected(index);
    track.current?.scrollTo({ x: index * (card + GAP), animated: true });
  }

  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="pb-6 pt-4">
        <View style={gutter} className="gap-3 px-4">
          <Text variant="h1" accessibilityRole="header">
            {t('outline.title')}
          </Text>
          <Text variant="body" muted>
            {t('outline.lead')}
          </Text>
        </View>

        <ScrollView
          ref={track}
          horizontal
          accessibilityRole="radiogroup"
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={card + GAP}
          onScroll={onScroll}
          scrollEventThrottle={32}
          className="mt-6"
          // Luften i siderne lægger det valgte kort midt på skærmen.
          contentContainerStyle={{ gap: GAP, paddingHorizontal: (width - card) / 2 }}
        >
          {proposals.map((proposal, index) => (
            <Pressable
              key={proposal.style}
              accessibilityRole="radio"
              accessibilityState={{ checked: index === selected }}
              onPress={() => show(index)}
              style={{ width: card }}
              className={`rounded-box border-2 bg-base-200 p-5 ${index === selected ? border : 'border-base-300'}`}
            >
              <Text variant="label" muted>
                {t(`outline.style.${proposal.style}`)}
              </Text>
              <Text variant="lead" className="mt-1.5 font-sans-bold">
                {proposal.title}
              </Text>
              <Text variant="body" muted className="mt-2">
                {proposal.description}
              </Text>
              <View className="mt-4 gap-2.5">
                {proposal.chapters.map((chapter, i) => (
                  <View key={chapter.title} className="flex-row gap-2">
                    <Text variant="body">{i + 1}.</Text>
                    <View className="flex-1">
                      <Text variant="body" className="font-sans-medium">
                        {chapter.title}
                      </Text>
                      {summaries && (
                        <Text variant="bodySm" muted>
                          {chapter.summary}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </Pressable>
          ))}
        </ScrollView>

        <View className="mt-1 flex-row justify-center gap-1">
          {proposals.map((proposal, index) => (
            <Pressable
              key={proposal.style}
              accessibilityRole="button"
              accessibilityLabel={t('outline.proposal', { current: index + 1, total: proposals.length })}
              accessibilityState={{ selected: index === selected }}
              onPress={() => show(index)}
              className="h-11 w-11 items-center justify-center"
            >
              <View className={`h-2.5 w-2.5 rounded-full ${index === selected ? 'bg-primary' : 'bg-base-300'}`} />
            </Pressable>
          ))}
        </View>
        <Button
          variant="ghost"
          label={t(summaries ? 'outline.hideSummaries' : 'outline.showSummaries')}
          onPress={() => setSummaries(!summaries)}
        />
      </ScrollView>

      <Footer note={t('outline.chooseNote')} error={choose.isError && <ErrorToast message={t('outline.error')} />}>
        {/* Når valget er gemt, har dispositionen en ny status, og skærmen går selv videre. */}
        <Button label={t('outline.choose')} loading={choose.isPending} onPress={() => choose.mutate(selected)} />
      </Footer>
    </>
  );
}
