import { useApproveChapters, useBook, useBookChapters } from '@storvify/api-client';
import { approvedChapters, bookPath, pageCount, type Book, type BookChapter, type BookChapters } from '@storvify/shared';
import { Redirect, router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Sheet } from '../../components/ui/sheet';
import { ProgressBar } from '../../components/ui/progress-bar';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { isOpenRequest, readChapters } from './chapters';
import { Footer, HelpButton, Working } from './parts';
import { ReviewGuide, reviewGuideSeen } from './review-guide';
import { usePageGutter } from '../../lib/tablet';

/**
 * Gennemlæsningen (webbens pages/book/review.tsx, docs/STORY_FLOW.md):
 * kapitlerne som en indholdsfortegnelse og "Godkend bogen" i bunden, når alle
 * kapitler er godkendt. Godkendelsen låser teksten, så den kan læses op.
 */
export function ReviewScreen({ id }: { id: string }) {
  const { t } = useI18n();
  const { data: book, isPending } = useBook(id);
  const chapters = useBookChapters(id);
  const bookId = book?.id;
  const locked = chapters.data?.locked;
  // null, til enheden har svaret. Læses igen, hver gang man kommer fra et kapitel.
  const [read, setRead] = useState<number[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (bookId) void readChapters(bookId).then((saved) => active && setRead(saved));
      return () => {
        active = false;
      };
    }, [bookId]),
  );
  // Guiden åbner af sig selv første gang; en låst bog har intet at godkende.
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    if (locked !== false) return;
    let active = true;
    void reviewGuideSeen().then((saw) => active && !saw && setGuide(true));
    return () => {
      active = false;
    };
  }, [locked]);

  if (isPending || chapters.isPending) return <Loading />;
  // Kun uden data: et kald, der fejler undervejs, smider ikke brugeren ud.
  if (!book || !chapters.data) return <Redirect href="/" />;
  // Før bogen er færdigskrevet, er der intet at læse: bogens indgang viser rejsen.
  if (chapters.data.status !== 'written') return <Redirect href={bookPath(id) as Href} />;
  if (read === null) return <Loading />;

  return (
    <View className="flex-1 bg-base-100">
      <Header
        title={t('review.title')}
        backLabel={t(book.progress.stage === 'ready' ? 'book.toBook' : 'book.toOverview')}
        right={<HelpButton onPress={() => setGuide(true)} />}
      />
      <ReviewList id={id} book={book} text={chapters.data} read={read} />
      {guide && <ReviewGuide onClose={() => setGuide(false)} />}
    </View>
  );
}

function ReviewList({ id, book, text, read }: { id: string; book: Book; text: BookChapters; read: number[] }) {
  const { t } = useI18n();
  const approve = useApproveChapters(id);
  const gutter = usePageGutter(768);
  // Arket, der spørger, før teksten låses.
  const [confirming, setConfirming] = useState(false);
  const { chapters, locked } = text;
  const approved = approvedChapters(
    chapters.map((chapter) => chapter.index),
    locked,
    read,
  );
  const pages = chapters.reduce((sum, chapter) => sum + pageCount(chapter.wordCount), 0);
  const readLabel = t('review.readCount', { read: approved.size, total: chapters.length });
  // Et åbent ønske skal afgøres før låsen.
  const openRequest = chapters.some(isOpenRequest);
  const allRead = approved.size === chapters.length;

  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="px-4 pb-8 pt-3" contentContainerStyle={gutter}>
        <View className="mb-3 flex-row flex-wrap gap-x-4">
          {[
            t(chapters.length === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: chapters.length }),
            t(pages === 1 ? 'review.pages.one' : 'review.pages.other', { count: pages }),
            readLabel,
          ].map((part) => (
            <Text key={part} variant="body" muted>
              {part}
            </Text>
          ))}
        </View>
        <ProgressBar percent={(approved.size / chapters.length) * 100} accessibilityLabel={readLabel} />
        {locked && (
          <View className="mt-5 flex-row gap-3">
            <View className="pt-1">
              <Icon name="lock" size={20} />
            </View>
            <Text variant="body" muted className="flex-1">
              {t('review.locked')}
            </Text>
          </View>
        )}
        <View className="mt-5">
          {chapters.map((chapter, i) => (
            <View key={chapter.index} className={i > 0 ? 'border-t border-base-300' : ''}>
              <ChapterRow
                chapter={chapter}
                approved={approved.has(chapter.index)}
                onPress={() => router.push(bookPath(id, 'review', chapter.index + 1) as Href)}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      {!locked && (
        <Footer
          // At alle kapitler skal godkendes først, står i hjælpen (?). At teksten
          // låses, siger arket, der åbner ved tryk.
          note={openRequest ? t('review.requestOpen') : undefined}
          error={approve.isError && <ErrorToast message={t('review.approveError')} />}
        >
          <Button label={t('review.approve')} disabled={openRequest || !allRead} onPress={() => setConfirming(true)} />
        </Footer>
      )}
      {confirming && (
        <Sheet
          onClose={() => setConfirming(false)}
          header={
            <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
              {t('review.confirmTitle')}
            </Text>
          }
        >
          {(close) => (
            <View className="gap-3 px-6 pb-6 pt-2">
              <Text variant="body" muted>
                {t('review.lockNote')}
              </Text>
              <Button
                label={t('review.approve')}
                loading={approve.isPending}
                // Bogens side erstatter kapitellisten, så tilbage ikke fører til
                // en liste, der er godkendt (#112).
                onPress={() =>
                  approve.mutate(undefined, {
                    onSuccess: () => router.replace(bookPath(book) as Href),
                    onError: close,
                  })
                }
                className="mt-3 min-h-14"
              />
              <Button variant="soft" label={t('review.confirmCancel')} onPress={close} />
            </View>
          )}
        </Sheet>
      )}
    </>
  );
}

function ChapterRow({ chapter, approved, onPress }: { chapter: BookChapter; approved: boolean; onPress: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const count = pageCount(chapter.wordCount);
  const status = chapter.request?.status;
  // Et ønske i gang, eller et, der venter på Behold/Fortryd, står på linjen i stedet for sidetallet.
  const detail =
    status === 'pending'
      ? t('review.requestPending')
      : status === 'proposed'
        ? t('review.requestProposed')
        : t(count === 1 ? 'review.pages.one' : 'review.pages.other', { count });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[chapter.index + 1, chapter.title, detail, t(approved ? 'review.read' : 'review.open')].join(', ')}
      onPress={onPress}
      className="-mx-2 my-1 min-h-16 flex-row items-center gap-3 rounded-2xl px-2 py-4 active:bg-base-200"
    >
      <Text variant="h1" muted={approved} className="min-w-8">
        {chapter.index + 1}
      </Text>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="lead" className="font-display">
          {chapter.title}
        </Text>
        {status === 'pending' ? (
          <Working label={detail} />
        ) : (
          <Text variant="bodySm" muted={status !== 'proposed'} className={status === 'proposed' ? 'font-sans-bold' : ''}>
            {detail}
          </Text>
        )}
      </View>
      {approved ? (
        <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
          <Icon name="check" size={16} color={colors.primaryContent} />
        </View>
      ) : (
        <View className="flex-row items-center gap-1">
          <Text variant="bodySm" className="font-sans-medium">
            {t('review.open')}
          </Text>
          <Icon name="chevronRight" size={16} />
        </View>
      )}
    </Pressable>
  );
}
