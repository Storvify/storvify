import { useBook, useBookChapters } from '@storvify/api-client';
import { bookPath, wordDiff, type Book, type BookChapter } from '@storvify/shared';
import { Redirect, router, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { useTheme } from '../../lib/theme';
import { markSeen, seen } from '../interview/seen';
import { OpenRequestPanel, RequestButton, RequestForm } from './chapter-request';
import { isOpenRequest, markRead, readChapters } from './chapters';
import { Footer, HelpButton, Working } from './parts';
import { ParagraphActions, ReportPanel, type ParagraphAction } from './report-text';
import { ReviewGuide } from './review-guide';
import { useReadingScroll } from './use-reading-scroll';
import { usePageGutter } from '../../lib/tablet';

const MARK_HINT_KEY = 'storvify.markHintSeen';

/**
 * Ét kapitel i gennemlæsningen (ReviewChapter i webbens pages/book/review.tsx).
 * Kapitlet er godkendt, når man trykker på "Godkend og næste", ikke når det
 * åbnes. Et tryk på et afsnit åbner feltet til et ønske lige under det.
 */
export function ChapterScreen({ id, index }: { id: string; index: number }) {
  const { session } = useSession();
  const { data: book, isPending } = useBook(id);
  const chapters = useBookChapters(id);
  const bookId = book?.id;
  // Godkendt før på enheden: så skal man ikke rulle til bunden igen.
  const [approvedBefore, setApprovedBefore] = useState(false);
  useEffect(() => {
    if (!bookId) return;
    let active = true;
    void readChapters(bookId).then((read) => active && setApprovedBefore(read.includes(index)));
    return () => {
      active = false;
    };
  }, [bookId, index]);

  if (isPending || chapters.isPending || !session) return <Loading />;
  // Kun uden data: et kald, der fejler undervejs, smider ikke brugeren ud.
  if (!book || !chapters.data) return <Redirect href="/" />;
  const chapter = chapters.data.chapters[index];
  if (!chapter) return <Redirect href={bookPath(id, 'review') as Href} />;

  return (
    <Chapter
      id={id}
      book={book}
      userId={session.user.id}
      chapter={chapter}
      position={index}
      total={chapters.data.chapters.length}
      locked={chapters.data.locked}
      approvedBefore={approvedBefore}
    />
  );
}

function Chapter({
  id,
  book,
  userId,
  chapter,
  position,
  total,
  locked,
  approvedBefore,
}: {
  id: string;
  book: Book;
  userId: string;
  chapter: BookChapter;
  position: number;
  total: number;
  locked: boolean;
  approvedBefore: boolean;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  const [headerHeight, setHeaderHeight] = useState(insets.top + 56);
  const { scroll, content, progress, hidden, reachedEnd, nearEnd, reveal, onScroll, onLayout, onContentSizeChange } =
    useReadingScroll(headerHeight);
  const [guide, setGuide] = useState(false);
  // Det afsnit, brugeren har markeret for at bede om en ændring i det.
  const [marked, setMarked] = useState<string | null>(null);
  // Hvad de vil med det. Null, til de har valgt i ParagraphActions.
  const [action, setAction] = useState<ParagraphAction | null>(null);
  // Der er valgt "Et bestemt afsnit": et tryk på et afsnit markerer det.
  const [picking, setPicking] = useState(false);
  // Feltet til et ønske for hele kapitlet er åbnet. Et ønske, AI'en ikke kunne
  // bruge, åbner det af sig selv, så man kan prøve igen.
  const [wholeOpen, setWholeOpen] = useState<boolean | null>(null);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    void seen(MARK_HINT_KEY).then((saw) => setHint(!saw));
  }, []);
  const typing = useKeyboardShown();
  const text = useRef<ComponentRef<typeof View>>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);

  const request = chapter.request;
  const open = isOpenRequest(chapter);
  // Afsnit kan markeres, når teksten ikke er låst, og intet ønske venter.
  const canMark = !locked && !open;
  const whole = wholeOpen ?? (request?.status === 'unclear' || request?.status === 'failed');
  const formOpen = canMark && (marked !== null || whole);
  // Et åbent ønske til ét afsnit står under afsnittet, ikke nederst.
  const inlineRequest = open && chapter.paragraphs.some((p) => p.id === request?.paragraphId);
  const proposal = new Map(
    request?.status === 'proposed' ? request.paragraphs.map((p) => [p.id, p.text]) : [],
  );
  const draftKey = { userId, bookId: book.id, topicKey: `chapter-request-${chapter.index}`, question: 'wish' };

  function mark(paragraphId: string) {
    setMarked(marked === paragraphId ? null : paragraphId);
    // Er afsnittet valgt fra "Bed om en ændring" nederst, er valget taget.
    setAction(picking ? 'change' : null);
    setPicking(false);
    setHint(false);
    markSeen(MARK_HINT_KEY);
  }

  // Androids tilbageknap lukker først feltet eller valget af afsnit.
  const dismissible = canMark && (marked !== null || picking);
  useEffect(() => {
    if (!dismissible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setMarked(null);
      setPicking(false);
      return true;
    });
    return () => subscription.remove();
  }, [dismissible]);

  const last = position + 1 === total;
  // En færdig bog læses fra bogsiden, så vejen tilbage går dertil.
  const back = bookPath(id, book.progress.stage === 'ready' ? 'read' : 'review');
  // Kapitlerne erstatter hinanden, så tilbage altid går til listen.
  const toChapter = (number: number) => router.replace(bookPath(id, 'review', number) as Href);
  const toBack = () => router.dismissTo(back as Href);
  const next = () => (last ? toBack() : toChapter(position + 2));
  const readToEnd = reachedEnd || approvedBefore;

  const openPanel = (inline: boolean) =>
    request && (
      <View ref={panel} collapsable={false}>
        <OpenRequestPanel
          bookId={id}
          request={request}
          quote={chapter.paragraphs.find((p) => p.id === request.paragraphId)?.text ?? null}
          inline={inline}
          onDecided={() => {
            setMarked(null);
            setWholeOpen(null);
          }}
        />
      </View>
    );
  const form = (paragraphId?: string) => (
    // Panelet skifter højde, når man taler eller skriver; så rulles det frem.
    // Er det åbnet af sig selv nederst, bliver man, hvor man er i teksten.
    <View
      ref={panel}
      collapsable={false}
      onLayout={() => {
        if (paragraphId || wholeOpen || typing) reveal(panel, 'nearest');
      }}
    >
      {paragraphId && action === null ? (
        <ParagraphActions onChoose={setAction} onClose={() => setMarked(null)} />
      ) : paragraphId && action === 'report' ? (
        <ReportPanel
          key={paragraphId}
          bookId={id}
          index={chapter.index}
          paragraphId={paragraphId}
          onChange={() => setAction('change')}
          onClose={() => setMarked(null)}
        />
      ) : (
        <RequestForm
          key={paragraphId ?? 'chapter'}
          bookId={id}
          index={chapter.index}
          request={request}
          draftKey={draftKey}
          paragraphId={paragraphId}
          notSaid={paragraphId !== undefined && action === 'notSaid'}
          onClose={() => (paragraphId ? setMarked(null) : setWholeOpen(false))}
        />
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base-100">
      <View className="flex-1 overflow-hidden">
        <ScrollView
          ref={scroll}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={onContentSizeChange}
          onLayout={(event) => {
            onLayout(event);
            // Tastaturet tog noget af pladsen. Android ruller lidt efter selv
            // skrivefeltet frem og skjuler "Send", så der ventes på det.
            if (!formOpen || !typing) return;
            if (Platform.OS === 'android') setTimeout(() => reveal(panel, 'nearest'), 500);
            else reveal(panel, 'nearest');
          }}
          keyboardShouldPersistTaps="handled"
          scrollIndicatorInsets={{ top: headerHeight - insets.top }}
        >
          <View ref={content} collapsable={false} style={{ paddingTop: headerHeight + 16, ...gutter }} className="px-4 pb-10">
            <View ref={text} collapsable={false}>
              <Text variant="h1" accessibilityRole="header">
                {chapter.title}
              </Text>
              {/* Et ønske til hele kapitlet: status står også øverst, da vi først
                  ved, hvilke afsnit der ændres, når forslaget er klar. */}
              {request?.status === 'pending' && !request.paragraphId && (
                <View className="mt-5 rounded-2xl bg-primary/10 px-4 py-3">
                  <Working label={t('request.pending')} />
                </View>
              )}
              {canMark && picking ? (
                <View accessibilityLiveRegion="polite" className="mt-5 flex-row items-center gap-3 rounded-2xl bg-primary/10 py-1 pl-4 pr-1">
                  <Icon name="pencil" size={20} />
                  <Text variant="body" className="flex-1 py-2">
                    {t('request.pickHint')}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPicking(false)}
                    className="min-h-11 justify-center rounded-full px-3 active:bg-primary/10"
                  >
                    <Text variant="bodySm" className="font-sans-medium">
                      {t('request.cancel')}
                    </Text>
                  </Pressable>
                </View>
              ) : canMark && hint ? (
                <View className="mt-4 flex-row gap-2.5">
                  <View className="pt-0.5">
                    <Icon name="pencil" size={18} />
                  </View>
                  <Text variant="bodySm" muted className="flex-1">
                    {t('request.markHint')}
                  </Text>
                </View>
              ) : null}
            </View>

            <View className="mt-6 gap-4">
              {chapter.paragraphs.map((paragraph) => {
                const here = request?.paragraphId === paragraph.id;
                const proposed = proposal.get(paragraph.id);
                if (proposed !== undefined) {
                  return (
                    <View key={paragraph.id} className="gap-3">
                      <Proposed before={paragraph.text} after={proposed} />
                      {here && openPanel(true)}
                    </View>
                  );
                }
                // Mens afsnittet skrives om, er det dæmpet, men kan stadig læses.
                if (here && request?.status === 'pending') {
                  return (
                    <View key={paragraph.id} ref={panel} collapsable={false} className="-mx-2 gap-2 rounded-2xl bg-base-200 px-2 py-2">
                      <BookText muted>{paragraph.text}</BookText>
                      <Working label={t('request.pendingParagraph')} />
                    </View>
                  );
                }
                // Et åbent ønske skal afgøres først, så et tryk viser det.
                if (!canMark) {
                  return (
                    <BookText key={paragraph.id} onPress={open ? () => reveal(panel, 'center') : undefined}>
                      {paragraph.text}
                    </BookText>
                  );
                }
                const isMarked = marked === paragraph.id;
                return (
                  <View key={paragraph.id} className="gap-2">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={paragraph.text}
                      accessibilityHint={t('request.mark')}
                      accessibilityState={{ expanded: isMarked }}
                      onPress={() => mark(paragraph.id)}
                      className={`-mx-2 rounded-2xl px-2 py-1 ${isMarked ? 'bg-primary/10' : picking ? 'bg-primary/5 active:bg-primary/10' : 'active:bg-base-200'}`}
                    >
                      <BookText>{paragraph.text}</BookText>
                    </Pressable>
                    {isMarked && form(paragraph.id)}
                  </View>
                );
              })}
            </View>

            {/* Nederst: et ønske til hele kapitlet, eller status på et sendt. Er
                et afsnit markeret, står feltet under afsnittet i stedet. */}
            {!locked && (
              <View className="mt-8">
                {open
                  ? !inlineRequest && openPanel(false)
                  : marked === null &&
                    (whole ? (
                      form()
                    ) : (
                      <RequestButton
                        onPick={() => {
                          setPicking(true);
                          reveal(text, 'start');
                        }}
                        onChapter={() => setWholeOpen(true)}
                      />
                    ))}
              </View>
            )}
          </View>
        </ScrollView>

        <SlidingHeader
          hidden={hidden}
          progress={progress}
          height={headerHeight}
          onHeight={setHeaderHeight}
        >
          <Header
            title={t('review.chapter', { current: position + 1, total })}
            backLabel={t('review.toChapters')}
            right={<HelpButton onPress={() => setGuide(true)} />}
          />
        </SlidingHeader>
      </View>

      {/* Mens man skriver et ønske, får feltet pladsen. */}
      {!typing && (
        // Pilen ville dække teksten i feltet til et ønske, så dér er den også væk.
        <Footer scrollHint={canMark && !readToEnd && !nearEnd && !formOpen ? t('review.readToEnd') : undefined}>
          <View className="flex-row items-center gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(position > 0 ? 'review.previous' : 'review.toChapters')}
              onPress={() => (position > 0 ? toChapter(position) : toBack())}
              className="h-14 w-14 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
            >
              <Icon name="chevronLeft" size={24} />
            </Pressable>
            {canMark ? (
              // Kapitlet kan først godkendes, når man har læst det til ende.
              <Button
                label={t(last ? 'review.approveBack' : 'review.approveNext')}
                disabled={!readToEnd}
                onPress={() => void markRead(book.id, chapter.index).then(next)}
                className="min-h-14 flex-1"
              />
            ) : (
              <Button label={t(last ? 'review.toChapters' : 'review.next')} onPress={next} className="min-h-14 flex-1" />
            )}
          </View>
        </Footer>
      )}
      {guide && <ReviewGuide onClose={() => setGuide(false)} />}
    </KeyboardAvoidingView>
  );
}

// Bogens tekst: lidt større end brødteksten og med god luft mellem linjerne.
function BookText(props: TextProps & { muted?: boolean }) {
  const { textScale } = useTheme();
  return <Text {...props} style={{ fontSize: 19 * textScale, lineHeight: 32 * textScale }} />;
}

// Et forslag i teksten med de nye ord markeret, så man kan se, hvad der er ændret.
function Proposed({ before, after }: { before: string; after: string }) {
  const { t } = useI18n();
  const { textScale } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${t('request.changed')} ${after}`}
      className="-mx-2 rounded-2xl border-l-4 border-primary bg-base-200 px-3 py-2"
    >
      <BookText>
        {wordDiff(before, after).pieces.map((piece, i) =>
          piece.changed ? (
            <Text
              key={i}
              className="bg-primary/20 font-sans-bold"
              style={{ fontSize: 19 * textScale, lineHeight: 32 * textScale }}
            >
              {piece.text}
            </Text>
          ) : (
            piece.text
          ),
        )}
      </BookText>
    </View>
  );
}

// Toppen, der glider op bag statuslinjen, og læselinjen, der følger med under den.
function SlidingHeader({
  hidden,
  progress,
  height,
  onHeight,
  children,
}: {
  hidden: Animated.Value;
  progress: Animated.Value;
  height: number;
  onHeight: (height: number) => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const translateY = hidden.interpolate({ inputRange: [0, 1], outputRange: [0, insets.top - height] });
  return (
    <>
      <Animated.View
        onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, transform: [{ translateY }] }}
      >
        <View className="border-b border-base-300 bg-base-100">{children}</View>
      </Animated.View>
      <View pointerEvents="none" style={{ height: insets.top }} className="absolute inset-x-0 top-0 bg-base-100" />
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        // Læselinjen står under toppen og følger den: med toppen fremme lige
        // under den, og når den er gledet væk, lige under statuslinjen.
        style={{
          position: 'absolute',
          top: height - 3,
          left: 0,
          right: 0,
          height: 3,
          backgroundColor: colors.primary,
          transformOrigin: 'left',
          transform: [{ translateY }, { scaleX: progress }],
        }}
      />
    </>
  );
}

function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}
