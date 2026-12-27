import { useBooks, usePayableBooks, useProfile } from '@storvify/api-client';
import { formatDuration, newBookPath, type Book } from '@storvify/shared';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cover } from '../../components/book/book-cover';
import { Icon } from '../../components/icons';
import { Avatar } from '../../components/settings/avatar';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { useTheme } from '../../lib/theme';
import { Onboarding } from '../onboarding/onboarding';
import { TourTarget } from '../onboarding/tour-target';
import { usePlayerInset } from '../player';
import { BookMenu } from './book-menu';
import { BookRow, BookTile, ExampleTile, NewBookRow, NewBookTile } from './book-tiles';
import { ContinueCard, ExampleContinueCard, FirstBookCard, PayableCard } from './continue-card';
import { HandoverOffers } from './handover-card';
import { LibrarySkeleton } from './library-skeleton';
import { isFinished } from './links';
import { useView } from './use-view';
import { useTablet } from '../../lib/tablet';

const GUTTER = 16;
const GAP = 12;
// Webbens mål fra md.
const TABLET_GUTTER = 24;
const TABLET_GAP = 32;
// Rundingerne på det, turen fremhæver: panelet (rounded-box), kortene, rækkens
// bogknap (rounded-2xl, men rækken har luft om sig) og pillen "Begynd en ny bog".
const RADIUS = { box: 24, tile: 20, row: 16, pill: 999 };
// Fra den tekststørrelse er to kort ved siden af hinanden for smalle, så bøgerne står som liste.
const LARGE_TEXT = 1.3;

/**
 * Appens forside (webbens library.tsx på mobilbredde): hilsen, "Fortsæt hvor
 * du slap" og bøgerne på hylden. Uden bøger står
 * eksemplet "Mit liv", til turen er slut, og derefter én boks, der begynder
 * den første bog.
 */
export function LibraryScreen() {
  const { t } = useI18n();
  const bottom = usePlayerInset();
  const { width, fontScale } = useWindowDimensions();
  const { textScale } = useTheme();
  const { data: books, isPending, isFetching, refetch } = useBooks();
  const { data: payable, refetch: refetchPayable } = usePayableBooks();
  const userId = useSession().session?.user.id ?? '';
  const onboarded = useProfile(userId).data?.onboarded ?? true;
  // Turen peger på eksemplerne. Sæt den til true for altid at vise dem uden bøger.
  const examples = !onboarded;
  const [view, setView] = useView();
  const [menu, setMenu] = useState<Book | null>(null);
  const [pulled, setPulled] = useState(false);
  // Turen i onboardingen ruller målet frem.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const scrollBy = useCallback((dy: number, animated: boolean) => {
    scroll.current?.scrollTo({ y: Math.max(0, offset.current + dy), animated });
  }, []);

  // Forsiden bliver liggende under de andre skærme, så den henter bøgerne
  // igen, når man kommer tilbage til den.
  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
      void refetchPayable({ cancelRefetch: false });
    }, [refetch, refetchPayable]),
  );

  const tablet = useTablet();
  const gutter = tablet ? TABLET_GUTTER : GUTTER;
  const gap = tablet ? TABLET_GAP : GAP;
  const columns = tablet ? 3 : 2;
  const tile = Math.floor((width - 2 * gutter - (columns - 1) * gap) / columns);
  const large = fontScale * textScale >= LARGE_TEXT;

  return (
    <View className="flex-1 bg-base-100">
      <TopBar newBook={tablet} tour={books !== undefined && books.length > 1} />
      <ScrollView
        ref={scroll}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: bottom + 32 }}
        contentContainerClassName="pt-6 md:pt-[40px]"
        refreshControl={
          <RefreshControl
            refreshing={pulled}
            onRefresh={() => {
              setPulled(true);
              void Promise.all([refetch(), refetchPayable()]).finally(() => setPulled(false));
            }}
          />
        }
      >
        {isPending ? (
          <LibrarySkeleton tile={tile} />
        ) : !books ? (
          <View className="gap-4">
            <Alert message={t('library.error')} />
            <Button variant="soft" icon="retry" label={t('interview.retry')} onPress={() => void refetch()} />
          </View>
        ) : (
          <View className="gap-8 md:gap-[40px]">
            <Greeting books={books} />
            {payable?.books.map((book) => <PayableCard key={book.id} book={book} />)}
            <HandoverOffers userId={userId} />
            {books.length === 0 && !examples ? (
              <>
                <FirstBookCard />
                <EmptyShelf />
              </>
            ) : (
              <>
                <Continue books={books} />
                <Shelf
                  books={books}
                  tile={tile}
                  view={large ? 'list' : view}
                  onView={large ? undefined : setView}
                  onMenu={setMenu}
                />
              </>
            )}
          </View>
        )}
      </ScrollView>
      {menu ? <BookMenu book={menu} onClose={() => setMenu(null)} /> : null}
      {/* Først når bøgerne står der, så turen kan finde dem. */}
      {books && !onboarded ? (
        <Onboarding userId={userId} hasBook={books.length > 0} loading={isFetching} scrollBy={scrollBy} />
      ) : null}
    </View>
  );
}

// Logoet og profilbilledet, der åbner indstillingerne, hvor man også logger ud.
// På en tablet står "Ny bog" ved siden af, som i webbens top. tour: turen peger
// på knappen, når hylden ikke selv har "Begynd en ny bog".
function TopBar({ newBook, tour }: { newBook: boolean; tour: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const button = (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(newBookPath() as Href)}
      className="min-h-[48px] flex-row items-center gap-[8px] rounded-field bg-primary px-[22px] active:opacity-80"
    >
      <Icon name="plus" size={20} color={colors.primaryContent} />
      <Text className="font-sans-bold text-[17px] leading-[24px] text-primary-content">{t('newBook')}</Text>
    </Pressable>
  );
  const insets = useSafeAreaInsets();
  const userId = useSession().session?.user.id ?? '';
  const profile = useProfile(userId).data;
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-base-300">
      <View className="h-16 flex-row items-center justify-between px-[16px] md:h-[84px] md:px-[24px]">
        <Logo />
        <View className="flex-row items-center gap-[16px]">
          {newBook && tour ? (
            <TourTarget name="new-book" radius={RADIUS.pill}>
              {button}
            </TourTarget>
          ) : newBook ? (
            button
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('account.settings')}
            onPress={() => router.push('/settings')}
            hitSlop={8}
            className="rounded-full active:opacity-80"
          >
            <TourTarget name="profile" radius={20}>
              <Avatar name={profile?.name ?? null} url={profile?.avatarUrl ?? null} size={40} />
            </TourTarget>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Greeting({ books }: { books: Book[] }) {
  const { t } = useI18n();
  const userId = useSession().session?.user.id ?? '';
  const profile = useProfile(userId).data;
  const tablet = useTablet();
  const name = profile?.name?.trim().split(/\s+/)[0];
  const chapters = books.reduce((sum, book) => sum + book.chapters.done, 0);
  const audio = books.reduce((sum, book) => sum + book.audioSeconds, 0);
  // Et tal vises kun, når der er noget at vise, så en ny bruger ikke møder tre nuller.
  const stats = [
    books.length > 0 && t(books.length === 1 ? 'library.bookCount.one' : 'library.bookCount.other', { count: books.length }),
    chapters > 0 && t(chapters === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: chapters }),
    audio > 0 && t('library.audio', { duration: formatDuration(audio, t) }),
  ].filter((stat) => stat !== false);
  return (
    <View className="flex-row items-center gap-[16px]">
      {tablet && name ? <Avatar name={name} url={profile?.avatarUrl ?? null} size={64} /> : null}
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="h1" accessibilityRole="header" className="md:text-[36px] md:leading-[44px]">
          {name ? t('library.greeting', { name }) : t('library.greetingNoName')}
        </Text>
        {stats.length > 0 ? (
          <View className="flex-row flex-wrap gap-x-4 md:gap-x-[28px]">
            {stats.map((stat) => (
              <Text key={stat} variant="bodySm" muted className="md:text-[16px]">
                {stat}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

// En nedtonet bog på hylden, så forsiden ikke er tom, før den første bog er begyndt.
function EmptyShelf() {
  const { t } = useI18n();
  const { scheme } = useTheme();
  return (
    <View className="gap-4">
      <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-[22px] leading-[28px] md:text-[28px] md:leading-[34px]">
        {t('books.title')}
      </Text>
      <View className="items-center rounded-box bg-base-200 py-10">
        <View className="opacity-60">
          <Cover title={t('continue.example.title')} cover={scheme === 'dark' ? 'cream' : 'bordeaux'} />
        </View>
      </View>
      <Text muted className="text-center">
        {t('library.emptyShelf')}
      </Text>
    </View>
  );
}

// Den ufærdige bog, der sidst skete noget i, som på web.
function Continue({ books }: { books: Book[] }) {
  if (books.length === 0) {
    return (
      <TourTarget name="continue" radius={RADIUS.box} example>
        <ExampleContinueCard />
      </TourTarget>
    );
  }
  const current = books
    .filter((book) => book.status !== 'failed' && book.progress.stage !== 'unknown' && !isFinished(book))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return current ? (
    <TourTarget name="continue" radius={RADIUS.box}>
      <ContinueCard book={current} />
    </TourTarget>
  ) : null;
}

// Alle bøgerne samlet, som på web, med "Begynd en ny bog" sidst. På en tablet
// står den kun der ved ingen eller én bog; derefter er knappen i toppen nok.
function Shelf({
  books,
  tile,
  view,
  onView,
  onMenu,
}: {
  books: Book[];
  tile: number;
  view: 'grid' | 'list';
  // Mangler, når teksten er så stor, at bøgerne altid står som liste.
  onView?: (view: 'grid' | 'list') => void;
  onMenu: (book: Book) => void;
}) {
  const { t } = useI18n();
  const tablet = useTablet();
  const newHere = !tablet || books.length < 2;

  return (
    <View className="gap-4 md:gap-[24px]">
      <View className="min-h-11 flex-row items-center justify-between gap-3">
        <Text variant="h3" accessibilityRole="header" className="shrink font-sans-bold text-[22px] leading-[28px] md:text-[28px] md:leading-[34px]">
          {t('books.title')}
        </Text>
        {onView && books.length > 0 && tablet ? (
          <View accessibilityLabel={t('books.view')} className="flex-row gap-[4px] rounded-full border border-base-300 p-[2px]">
            {(['grid', 'list'] as const).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={t(`books.view.${value}`)}
                accessibilityState={{ selected: view === value }}
                onPress={() => onView(value)}
                className={`h-[44px] w-[44px] items-center justify-center rounded-full ${view === value ? 'bg-base-200' : 'opacity-50'}`}
              >
                <Icon name={value} size={20} />
              </Pressable>
            ))}
          </View>
        ) : onView && books.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(view === 'list' ? 'books.view.grid' : 'books.view.list')}
            onPress={() => onView(view === 'list' ? 'grid' : 'list')}
            hitSlop={4}
            className="h-11 w-11 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
          >
            <Icon name={view === 'list' ? 'grid' : 'list'} size={20} />
          </Pressable>
        ) : null}
      </View>
      {view === 'list' && books.length > 0 ? (
        <View>
          {books.map((book, i) =>
            i === 0 ? (
              <TourTarget key={book.id} name="book" radius={RADIUS.row}>
                <BookRow book={book} onMenu={() => onMenu(book)} />
              </TourTarget>
            ) : (
              <BookRow key={book.id} book={book} onMenu={() => onMenu(book)} />
            ),
          )}
          <View className="border-t border-base-300">
            {newHere ? (
              <View className="self-start">
                <TourTarget name="new-book" radius={RADIUS.pill}>
                  <NewBookRow />
                </TourTarget>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={{ columnGap: tablet ? TABLET_GAP : GAP }} className="flex-row flex-wrap gap-y-6 md:gap-y-[32px]">
          {books.map((book, i) =>
            i === 0 ? (
              <TourTarget key={book.id} name="book" radius={RADIUS.tile}>
                <BookTile book={book} width={tile} onMenu={() => onMenu(book)} />
              </TourTarget>
            ) : (
              <BookTile key={book.id} book={book} width={tile} onMenu={() => onMenu(book)} />
            ),
          )}
          {books.length === 0 ? (
            <TourTarget name="book" radius={RADIUS.tile} example>
              <ExampleTile width={tile} />
            </TourTarget>
          ) : null}
          {newHere ? (
            <TourTarget name="new-book" radius={RADIUS.tile}>
              <NewBookTile width={tile} />
            </TourTarget>
          ) : null}
        </View>
      )}
    </View>
  );
}
