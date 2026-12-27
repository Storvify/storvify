import { useBook, useBookChapters } from '@storvify/api-client';
import { bookPath, readerPages, type BookChapter, type ReaderPage } from '@storvify/shared';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../../../../components/icons';
import { Header } from '../../../../../components/ui/header';
import { Loading } from '../../../../../components/ui/loading';
import { Sheet } from '../../../../../components/ui/sheet';
import { Text } from '../../../../../components/ui/text';
import { usePlayerInset } from '../../../../../features/player';
import { ChapterRow } from '../../../../../features/reader/chapter-row';
import { saveReaderPlace } from '../../../../../features/reader/place';
import { ReportTextLink } from '../../../../../features/review/report-text';
import { useI18n } from '../../../../../i18n/i18n';
import { useTheme } from '../../../../../lib/theme';
import { usePageGutter } from '../../../../../lib/tablet';

// Læseren (pages/book/reader.tsx i apps/app på mobilbredde): en færdig bog læses
// side for side. Siderne deles med samme regel som sidetallet (readerPages). Man
// bladrer med knapperne eller ved at swipe. Lyden spiller videre, og
// mini-afspilleren står nederst.
export default function Reader() {
  const { id, page } = useLocalSearchParams<{ id: string; page: string }>();
  const { t } = useI18n();
  const { colors, textScale } = useTheme();
  const bottom = usePlayerInset();
  const gutter = usePageGutter(768);
  const { data: book, isPending } = useBook(id);
  const { data: text, isPending: textPending } = useBookChapters(id);
  const list = text?.chapters;
  const pages = useMemo(() => (list ? readerPages(list) : []), [list]);
  const [contents, setContents] = useState(false);
  const number = Number(page);
  const current: ReaderPage | undefined = pages[number - 1];
  const first = current?.paragraphIds[0];
  const bookId = book?.id;

  // Stedet huskes, så "Læs" på bogsiden åbner her næste gang.
  useEffect(() => {
    if (bookId && first) saveReaderPlace(bookId, first);
  }, [bookId, first]);

  // Et bladr skifter siden på den samme skærm, så tilbage går til bogsiden.
  const go = useCallback(
    (to: number) => {
      if (to >= 1 && to <= pages.length) router.setParams({ page: String(to) });
    },
    [pages.length],
  );

  // Swipe: et vandret træk på mindst 60 px bladrer.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) >= 60) go(g.dx < 0 ? number + 1 : number - 1);
        },
      }),
    [go, number],
  );

  if (isPending || textPending) return <Loading />;
  if (!book || !text) return <Redirect href="/" />;
  // Kun en færdig bog læses her; ellers sender indgangen til det rigtige trin.
  if (book.progress.stage !== 'ready') return <Redirect href={bookPath(id) as Href} />;
  if (!current) return <Redirect href={(pages.length ? bookPath(id, 'read', 1) : bookPath(id, 'read')) as Href} />;

  const chapter = text.chapters.find((c) => c.index === current.chapterIndex)!;
  const paragraphs = new Map(chapter.paragraphs.map((p) => [p.id, p.text]));
  // Kapitlets titel står stort på dets første side, ellers kun øverst.
  const opens = pages.findIndex((p) => p.chapterIndex === chapter.index) === number - 1;

  return (
    <View className="flex-1 bg-base-100">
      <Header title={book.title} backLabel={t('flow.back')} />
      <View {...swipe.panHandlers} className="flex-1">
        {/* En ny side begynder øverst. */}
        <ScrollView
          key={number}
          contentContainerClassName="px-5 pt-2"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 8, ...gutter }}
        >
          <View className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1 flex-row flex-wrap gap-x-3">
              <Text variant="label" muted>{t('reader.chapter', { number: chapter.index + 1 })}</Text>
              {opens ? null : <Text variant="label" muted>{chapter.title}</Text>}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setContents(true)}
              className="min-h-12 flex-row items-center gap-1.5 rounded-full bg-base-200 pl-3 pr-4 active:bg-base-300"
            >
              <Icon name="list" size={20} />
              <Text variant="bodySm" className="font-sans-medium">{t('reader.contents')}</Text>
            </Pressable>
          </View>

          {opens ? <Text variant="h1" accessibilityRole="header" className="mt-6 md:mt-[32px] md:text-[32px] md:leading-[40px]">{chapter.title}</Text> : null}
          <View className="mt-6 gap-5">
            {current.paragraphIds.map((pid) => (
              <Text key={pid} style={{ fontSize: 20 * textScale, lineHeight: 34 * textScale }}>
                {paragraphs.get(pid)}
              </Text>
            ))}
          </View>

          <View className="mt-auto pt-10">
            <ReportTextLink
              key={number}
              bookId={id}
              index={chapter.index}
              shown={(p) => current.paragraphIds.includes(p.id)}
            />
          </View>
          <View accessibilityLabel={t('reader.pages')} className="flex-row items-center justify-between gap-3 pt-4">
            <PageButton label={t('reader.previous')} hidden={number === 1} className="bg-base-200" onPress={() => go(number - 1)}>
              <Icon name="chevronLeft" size={26} />
            </PageButton>
            <Text variant="bodySm" muted accessibilityLiveRegion="polite" className="shrink text-center">
              {t('reader.page', { current: number, total: pages.length })}
            </Text>
            <PageButton label={t('reader.next')} hidden={number === pages.length} className="bg-primary" onPress={() => go(number + 1)}>
              <Icon name="chevronRight" size={26} color={colors.primaryContent} />
            </PageButton>
          </View>
        </ScrollView>
      </View>

      {contents ? (
        <Contents chapters={text.chapters} pages={pages} here={chapter.index} onPick={go} onClose={() => setContents(false)} />
      ) : null}
    </View>
  );
}

// Forrige og næste side. På første og sidste side er pladsen tom, så sidetallet
// bliver i midten.
function PageButton({
  label,
  hidden,
  className,
  onPress,
  children,
}: {
  label: string;
  hidden: boolean;
  className: string;
  onPress: () => void;
  children: ReactNode;
}) {
  if (hidden) return <View className="h-[60px] w-[60px]" />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`h-[60px] w-[60px] items-center justify-center rounded-full active:opacity-80 ${className}`}
    >
      {children}
    </Pressable>
  );
}

// Indholdsfortegnelsen: kapitlerne med den side, de begynder på.
function Contents({
  chapters,
  pages,
  here,
  onPick,
  onClose,
}: {
  chapters: BookChapter[];
  pages: ReaderPage[];
  here: number;
  onPick: (page: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Sheet
      full
      maxWidth={512}
      onClose={onClose}
      header={<Text variant="h3" accessibilityRole="header" className="font-sans-bold">{t('reader.contents')}</Text>}
    >
      {(close) => (
        <ScrollView className="mt-3 flex-1" contentContainerClassName="gap-1 px-3 pb-4">
          {chapters.map((chapter) => {
            const page = pages.findIndex((p) => p.chapterIndex === chapter.index) + 1;
            const now = chapter.index === here;
            return (
              <ChapterRow
                key={chapter.index}
                number={chapter.index + 1}
                title={chapter.title}
                detail={now ? t('reader.here') : t('reader.startsAt', { page })}
                current={now}
                role="button"
                onPress={() => {
                  onPick(page);
                  close();
                }}
              />
            );
          })}
        </ScrollView>
      )}
    </Sheet>
  );
}
