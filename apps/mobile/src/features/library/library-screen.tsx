import { useBooks, useProfile } from '@storvify/api-client';
import { formatDuration, type Book } from '@storvify/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Avatar } from '../../components/settings/avatar';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { useTheme } from '../../lib/theme';
import { usePlayerInset } from '../player';
import { BookMenu } from './book-menu';
import { BookRow, BookTile, ExampleTile, NewBookRow, NewBookTile } from './book-tiles';
import { ContinueCard, ExampleContinueCard } from './continue-card';
import { LibrarySkeleton } from './library-skeleton';
import { isFinished } from './links';
import { useView } from './use-view';

const GUTTER = 16;
const GAP = 12;
// Fra den tekststørrelse er to kort ved siden af hinanden for smalle, så bøgerne står som liste.
const LARGE_TEXT = 1.3;

/**
 * Appens forside (webbens library.tsx på mobilbredde): hilsen, "Fortsæt hvor
 * du slap" og bøgerne på hylden, med de færdige for sig. Uden bøger står
 * eksemplet "Mit liv", og knappen begynder den første bog.
 */
export function LibraryScreen() {
  const { t } = useI18n();
  const bottom = usePlayerInset();
  const { width, fontScale } = useWindowDimensions();
  const { textScale } = useTheme();
  const { data: books, isPending, refetch } = useBooks();
  const [view, setView] = useView();
  const [menu, setMenu] = useState<Book | null>(null);
  const [pulled, setPulled] = useState(false);

  // Forsiden bliver liggende under de andre skærme, så den henter bøgerne
  // igen, når man kommer tilbage til den.
  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );

  const columns = width >= 768 ? 3 : 2;
  const tile = Math.floor((width - 2 * GUTTER - (columns - 1) * GAP) / columns);
  const large = fontScale * textScale >= LARGE_TEXT;

  return (
    <View className="flex-1 bg-base-100">
      <TopBar />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: bottom + 32 }}
        contentContainerClassName="pt-6"
        refreshControl={
          <RefreshControl
            refreshing={pulled}
            onRefresh={() => {
              setPulled(true);
              void refetch().finally(() => setPulled(false));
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
          <View className="gap-8">
            <Greeting books={books} />
            <Continue books={books} />
            <Shelves
              books={books}
              tile={tile}
              view={large ? 'list' : view}
              onView={large ? undefined : setView}
              onMenu={setMenu}
            />
          </View>
        )}
      </ScrollView>
      {menu ? <BookMenu book={menu} onClose={() => setMenu(null)} /> : null}
    </View>
  );
}

// Logoet og profilbilledet, der åbner indstillingerne, hvor man også logger ud.
function TopBar() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const userId = useSession().session?.user.id ?? '';
  const profile = useProfile(userId).data;
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-base-300">
      <View className="h-16 flex-row items-center justify-between px-4">
        <Logo className="h-8 w-[107px]" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('account.settings')}
          onPress={() => router.push('/settings')}
          hitSlop={8}
          className="rounded-full active:opacity-80"
        >
          <Avatar name={profile?.name ?? null} url={profile?.avatarUrl ?? null} size={48} />
        </Pressable>
      </View>
    </View>
  );
}

function Greeting({ books }: { books: Book[] }) {
  const { t } = useI18n();
  const userId = useSession().session?.user.id ?? '';
  const name = useProfile(userId).data?.name?.trim().split(/\s+/)[0];
  const chapters = books.reduce((sum, book) => sum + book.chapters.done, 0);
  const audio = books.reduce((sum, book) => sum + book.audioSeconds, 0);
  // Et tal vises kun, når der er noget at vise, så en ny bruger ikke møder tre nuller.
  const stats = [
    books.length > 0 && t(books.length === 1 ? 'library.bookCount.one' : 'library.bookCount.other', { count: books.length }),
    chapters > 0 && t(chapters === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: chapters }),
    audio > 0 && t('library.audio', { duration: formatDuration(audio, t) }),
  ].filter((stat) => stat !== false);
  return (
    <View className="gap-1">
      <Text variant="h1" accessibilityRole="header">
        {name ? t('library.greeting', { name }) : t('library.greetingNoName')}
      </Text>
      {stats.length > 0 ? (
        <View className="flex-row flex-wrap gap-x-4">
          {stats.map((stat) => (
            <Text key={stat} variant="bodySm" muted>
              {stat}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// Den ufærdige bog, der sidst skete noget i, som på web.
function Continue({ books }: { books: Book[] }) {
  if (books.length === 0) return <ExampleContinueCard />;
  const current = books
    .filter((book) => book.status !== 'failed' && book.progress.stage !== 'unknown' && !isFinished(book))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return current ? <ContinueCard book={current} /> : null;
}

/**
 * Bøgerne i gang og de færdige hver for sig. Er der kun den ene slags, hedder
 * hylden "Dine bøger". "Begynd en ny bog" står altid sidst på den første.
 */
function Shelves({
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
  const finished = books.filter(isFinished);
  const underway = books.filter((book) => !isFinished(book));
  const both = finished.length > 0 && underway.length > 0;
  const shelves = both
    ? [
        { title: t('mobile.library.underway'), books: underway },
        { title: t('mobile.library.finished'), books: finished },
      ]
    : [{ title: t('books.title'), books }];

  return shelves.map((shelf, i) => (
    <View key={shelf.title} className="gap-4">
      <View className="min-h-11 flex-row items-center justify-between gap-3">
        <Text variant="h3" accessibilityRole="header" className="shrink font-sans-bold text-[22px] leading-[28px]">
          {shelf.title}
        </Text>
        {i === 0 && onView && books.length > 0 ? (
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
          {shelf.books.map((book) => (
            <BookRow key={book.id} book={book} onMenu={() => onMenu(book)} />
          ))}
          <View className="border-t border-base-300">{i === 0 ? <NewBookRow /> : null}</View>
        </View>
      ) : (
        <View style={{ columnGap: GAP }} className="flex-row flex-wrap gap-y-6">
          {shelf.books.map((book) => (
            <BookTile key={book.id} book={book} width={tile} onMenu={() => onMenu(book)} />
          ))}
          {books.length === 0 ? <ExampleTile width={tile} /> : null}
          {i === 0 ? <NewBookTile width={tile} /> : null}
        </View>
      )}
    </View>
  ));
}
