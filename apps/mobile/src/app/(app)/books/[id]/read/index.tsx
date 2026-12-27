import { useBook, useBookAudio, useBookChapters } from '@storvify/api-client';
import { ownsBook, bookPath, formatDuration, pageCount, readByText, readerPages, sharedByText } from '@storvify/shared';
import { Redirect, router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookCover, Cover } from '../../../../../components/book/book-cover';
import { Icon } from '../../../../../components/icons';
import { Button } from '../../../../../components/ui/button';
import { Loading } from '../../../../../components/ui/loading';
import { Text } from '../../../../../components/ui/text';
import { listeningPlace, SoundWave, usePlayer, usePlayerInset, usePlayerSheet } from '../../../../../features/player';
import { ChapterRow } from '../../../../../features/reader/chapter-row';
import { readerPlace } from '../../../../../features/reader/place';
import { useI18n } from '../../../../../i18n/i18n';
import { appUrl } from '../../../../../lib/api';
import { useTheme } from '../../../../../lib/theme';
import { usePageGutter, useTablet } from '../../../../../lib/tablet';

// Bogsiden, når bogen er færdig (pages/book/book-home.tsx i apps/app på
// mobilbredde): omslag, titel og kapitler. Har bogen lyd, er lytning det første
// valg, og et kapitel afspilles med et tryk. Uden lyd åbner kapitlerne læseren.
export default function BookHome() {
  const { id, play, chapters: toChapters } = useLocalSearchParams<{ id: string; play?: string; chapters?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = usePlayerInset();
  const still = useReducedMotion();
  const { data: book, isPending } = useBook(id);
  const { data: text, isPending: textPending } = useBookChapters(id);
  const { data: audio } = useBookAudio(id);
  const player = usePlayer();
  const { playBook } = usePlayerSheet();
  const scroll = useRef<ScrollViewInstance>(null);
  const listY = useRef(0);
  // Listen står i en kolonne, så kolonnens egen plads lægges til.
  const columnY = useRef(0);
  const tablet = useTablet();
  const gutter = usePageGutter(1000);
  // Hvor man slap i læseren, og kapitlet, man slap i lydbogen (null: ikke
  // begyndt). Læses igen, hver gang siden vises.
  const [place, setPlace] = useState<{ read: string | null; heard: number | null }>({ read: null, heard: null });
  const bookId = book?.id;

  useFocusEffect(
    useCallback(() => {
      if (!bookId) return;
      let gone = false;
      void Promise.all([readerPlace(bookId), listeningPlace(bookId)]).then(([read, heard]) => {
        const begun = heard !== null && (heard.chapterIndex > 0 || heard.seconds > 0);
        if (!gone) setPlace({ read, heard: begun ? heard.chapterIndex : null });
      });
      return () => {
        gone = true;
      };
    }, [bookId]),
  );

  // Kapitlerne, der er læst op og kan afspilles.
  const playable = new Set(audio?.chapters.filter((c) => c.status === 'ready').map((c) => c.index));

  // Lyt-knappen på bogkortet i biblioteket åbner afspilleren (?play=1).
  const autoplay = play !== undefined && playable.size > 0;
  useEffect(() => {
    if (!autoplay || !book || !audio) return;
    router.setParams({ play: undefined });
    playBook(book, audio);
  }, [autoplay, book, audio, playBook]);

  // "Kapitler" i afspilleren fører hertil: rul ned til listen, når den er lagt.
  const listShown = text !== undefined && book !== undefined;
  useEffect(() => {
    if (!toChapters || !listShown) return;
    const timer = setTimeout(() => scroll.current?.scrollTo({ y: columnY.current + listY.current, animated: !still }), 350);
    return () => clearTimeout(timer);
  }, [toChapters, listShown, still]);

  if (isPending || textPending) return <Loading />;
  if (!book || !text) return <Redirect href="/" />;
  // Før bogen er klar, sender indgangen til det rigtige trin.
  if (book.progress.stage !== 'ready') return <Redirect href={bookPath(id) as Href} />;

  const here = player.source?.kind === 'book' && player.source.id === book.id;
  const shared = sharedByText(book, t);
  const list = text.chapters;
  const pages = list.reduce((sum, chapter) => sum + pageCount(chapter.wordCount), 0);
  // Læseren åbner på kapitlets første side, og "Læs" der, hvor man slap.
  const sheets = readerPages(list);
  const openPage = (found: number) => router.push(bookPath(id, 'read', Math.max(0, found) + 1) as Href);
  const openChapter = (index: number) => openPage(sheets.findIndex((page) => page.chapterIndex === index));
  const read = () =>
    here
      ? openChapter(player.chapterIndex)
      : openPage(sheets.findIndex((page) => place.read !== null && page.paragraphIds.includes(place.read)));
  const listenable = audio !== undefined && playable.size > 0;
  const heard = here ? player.chapterIndex : place.heard;

  return (
    <View className="flex-1 bg-base-100">
      <View style={{ paddingTop: insets.top }} className="px-2 pb-1 md:px-[16px] md:pt-[8px]">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.dismissTo('/')}
          className="min-h-12 flex-row items-center gap-1 self-start rounded-field pl-2 pr-4 active:bg-base-200"
        >
          <Icon name="chevronLeft" size={24} />
          <Text className="font-sans-medium">{t('nav.toLibrary')}</Text>
        </Pressable>
      </View>
      <ScrollView ref={scroll} contentContainerClassName="gap-6 px-4 pt-2 md:flex-row md:items-start md:gap-[56px] md:pt-[32px]" contentContainerStyle={{ paddingBottom: bottom + 16, ...gutter }}>
        {/* På en tablet står omslaget til venstre og resten til højre, som på web. */}
        {tablet ? <View className="rounded-box bg-base-200 p-[32px]"><Cover title={book.title} cover={book.coverColor} width={232} /></View> : <BookCover title={book.title} cover={book.coverColor} />}

        <View
          onLayout={(event) => {
            columnY.current = event.nativeEvent.layout.y;
          }}
          className="gap-6 md:min-w-0 md:flex-1"
        >
          <View className="items-center gap-2 md:items-start md:gap-[12px]">
            {shared ? (
              <View className="max-w-full flex-row items-center gap-2 rounded-selector bg-base-200 px-3 py-1.5">
                <Icon name="users" size={16} />
                <Text variant="bodySm" numberOfLines={1} className="shrink font-sans-medium">{shared}</Text>
              </View>
            ) : tablet ? (
              <Text variant="label" muted>{t('ready.eyebrow')}</Text>
            ) : null}
            <Text variant="h1" accessibilityRole="header" className="text-center md:text-left md:text-[52px] md:leading-[57px]">{book.title}</Text>
            <View className="flex-row flex-wrap justify-center gap-x-3">
              <Text variant="bodySm" muted className="md:text-[17px]">
                {t(list.length === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: list.length })}
              </Text>
              <Text variant="bodySm" muted className="md:text-[17px]">
                {book.audioSeconds > 0
                  ? t('ready.audiobook', { duration: formatDuration(book.audioSeconds, t) })
                  : t(pages === 1 ? 'review.pages.one' : 'review.pages.other', { count: pages })}
              </Text>
            </View>
            {listenable ? (
              <View className="flex-row items-center gap-1.5">
                <Icon name="mic" size={16} color={colors.baseContent} />
                <Text variant="bodySm" muted className="shrink md:text-[17px]">
                  {readByText(audio.voice, book, t)}
                </Text>
              </View>
            ) : null}
          </View>

          <View className="gap-3 md:flex-row md:flex-wrap">
            {listenable ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => playBook(book, audio, here ? player.chapterIndex : undefined)}
                className="min-h-[72px] flex-row items-center gap-4 rounded-box bg-primary px-5 py-3 active:opacity-80 md:min-h-[56px] md:gap-[10px] md:rounded-field md:px-[28px] md:py-[4px]"
              >
                <Icon name="play" size={26} color={colors.primaryContent} />
                <View className={tablet ? 'shrink' : 'min-w-0 flex-1'}>
                  <Text className="font-sans-bold text-primary-content">
                    {t(heard === null ? 'book.player' : 'mobile.player.resume')}
                  </Text>
                  {heard === null || tablet ? null : (
                    <Text variant="bodySm" className="text-primary-content/80">
                      {t('player.chapter', { current: heard + 1, total: list.length })}
                    </Text>
                  )}
                </View>
              </Pressable>
            ) : null}
            <View className="flex-row gap-3">
              <Button
                variant={listenable ? 'soft' : 'primary'}
                icon="book"
                label={t(listenable ? 'book.readChapter' : 'book.reader')}
                onPress={read}
                className={tablet ? 'min-h-14' : 'min-h-14 flex-1 px-3'}
              />
              {/* Kun ejeren deler bogen (docs/DOMAIN.md, "Adgang til en bog"). Dialogen åbnes på web indtil videre. */}
              {ownsBook(book) ? (
                <Button
                  variant="soft"
                  icon="userPlus"
                  label={t('mobile.book.share')}
                  onPress={() => void Linking.openURL(`${appUrl}${bookPath(book, 'read')}`)}
                  className={tablet ? 'min-h-14' : 'min-h-14 flex-1 px-3'}
                />
              ) : null}
            </View>
          </View>

          <View
            onLayout={(event) => {
              listY.current = event.nativeEvent.layout.y;
            }}
            className="gap-2.5"
          >
            <Text variant="label" muted accessibilityRole="header" className="px-1">{t('review.chapterNav')}</Text>
            {list.map((chapter) => {
              const count = pageCount(chapter.wordCount);
              const now = here && player.chapterIndex === chapter.index;
              // Et kapitel med lyd afspilles; uden lyd åbner det læseren.
              const sound = audio && playable.has(chapter.index);
              return (
                <ChapterRow
                  key={chapter.index}
                  number={chapter.index + 1}
                  title={chapter.title}
                  detail={now ? t('player.nowPlaying') : t(count === 1 ? 'review.pages.one' : 'review.pages.other', { count })}
                  current={now}
                  card
                  role={sound ? 'button' : 'link'}
                  onPress={() => (sound ? playBook(book, audio, chapter.index) : openChapter(chapter.index))}
                >
                  {/* Det kapitel, der er i gang, viser lydbølgen i stedet for afspil. */}
                  {now ? (
                    <SoundWave playing={player.playing} color={colors.baseContent} height={22} />
                  ) : (
                    <Icon name={sound ? 'play' : 'chevronRight'} size={22} />
                  )}
                </ChapterRow>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
