import { bookCardSubtitle, newBookPath, sharedByText, type Book } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Cover } from '../../components/book/book-cover';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { CornerBadge, Label } from './corner-badge';
import { openBook } from './links';
import { useTablet } from '../../lib/tablet';

// Bogkortene i biblioteket, som kort i et gitter og som rækker i en liste.
// Kortet åbner bogen; mærket og ⋯-knappen ligger oven på det som deres egne
// knapper, så en skærmlæser finder dem hver for sig.

const TILE = 'h-[224px] items-center rounded-[20px] md:h-[288px] md:rounded-box';

function Lines({ text }: { text: string | string[] }) {
  return [text].flat().map((line) => (
    <Text key={line} variant="bodySm" muted>
      {line}
    </Text>
  ));
}

function MenuButton({ book, onPress }: { book: Book; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('books.actions', { title: book.title })}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border border-base-300 bg-base-100 active:bg-base-300"
    >
      <Icon name="more" size={22} />
    </Pressable>
  );
}

// En bog, en anden har delt med brugeren: et ikon i kortets hjørne eller en
// linje i listen (inline). Navnet står også i ⋯-menuen.
function SharedBy({ text, inline = false }: { text: string | null; inline?: boolean }) {
  if (!text) return null;
  if (!inline) {
    return (
      <View className="absolute bottom-3 right-1.5 h-9 w-9 items-center justify-center rounded-full bg-base-100/80 md:right-[12px]">
        <View className="opacity-70">
          <Icon name="users" size={18} />
        </View>
      </View>
    );
  }
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="opacity-70">
        <Icon name="users" size={16} />
      </View>
      <Text variant="bodySm" muted numberOfLines={1} className="shrink">
        {text}
      </Text>
    </View>
  );
}

const spoken = (title: string, subtitle: string | string[]) => [title, subtitle].flat().join(', ');

export function BookTile({ book, width, onMenu }: { book: Book; width: number; onMenu: () => void }) {
  const { t, locale } = useI18n();
  const tablet = useTablet();
  const subtitle = bookCardSubtitle(book, t, locale);
  const shared = sharedByText(book, t);
  return (
    <View style={{ width }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken(book.title, [shared ?? [], subtitle].flat())}
        onPress={() => openBook(book)}
        className="gap-2.5 active:opacity-80 md:gap-[16px]"
      >
        <View className={`${TILE} justify-end bg-base-200 pb-3 md:pb-[16px]`}>
          <Cover title={book.title} cover={book.coverColor} width={tablet ? 140 : 104} />
          <SharedBy text={shared} />
        </View>
        <View className="gap-0.5">
          <Text className="font-sans-bold text-[17px] leading-[23px] md:text-[18px] md:leading-[25px]">{book.title}</Text>
          <Lines text={subtitle} />
        </View>
      </Pressable>
      <View pointerEvents="box-none" className="absolute left-1.5 top-4 md:left-[12px] md:top-[16px]">
        <CornerBadge book={book} />
      </View>
      <View className="absolute right-1.5 top-3 md:right-[12px] md:top-[16px]">
        <MenuButton book={book} onPress={onMenu} />
      </View>
    </View>
  );
}

export function BookRow({ book, onMenu }: { book: Book; onMenu: () => void }) {
  const { t, locale } = useI18n();
  const tablet = useTablet();
  const subtitle = bookCardSubtitle(book, t, locale);
  const shared = sharedByText(book, t);
  return (
    <View className="flex-row items-center gap-2 border-t border-base-300 py-3">
      <View className="min-w-0 flex-1 gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken(book.title, [shared ?? [], subtitle].flat())}
          onPress={() => openBook(book)}
          className="flex-row items-center gap-4 rounded-2xl active:bg-base-200"
        >
          <View className="rounded-xl bg-base-200 px-3 py-2">
            <Cover cover={book.coverColor} width={56} />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text numberOfLines={3} className="font-sans-bold text-[18px] leading-[24px]">
              {book.title}
            </Text>
            <SharedBy text={shared} inline />
          <Lines text={subtitle} />
          </View>
        </Pressable>
        {/* På linje med titlen, så teksten har hele bredden ved stor skrift. */}
        {tablet ? null : (
          <View className="ml-[91px] flex-row">
            <CornerBadge book={book} />
          </View>
        )}
      </View>
      {tablet ? (
        <View className="min-w-[128px] flex-row">
          <CornerBadge book={book} />
        </View>
      ) : null}
      <MenuButton book={book} onPress={onMenu} />
    </View>
  );
}

const newBook = () => router.push(newBookPath() as Href);

export function NewBookTile({ width }: { width: number }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={newBook} style={{ width }} className="active:opacity-80">
      <View className={`${TILE} justify-center gap-3 border border-base-300 px-3`}>
        <View className="h-14 w-14 items-center justify-center rounded-full bg-primary">
          <Icon name="plus" size={26} color={colors.primaryContent} />
        </View>
        <Text className="text-center font-sans-bold text-[17px] leading-[23px]">{t('books.new')}</Text>
      </View>
    </Pressable>
  );
}

export function NewBookRow() {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={newBook}
      className="mt-4 min-h-14 flex-row items-center gap-3 self-start rounded-full bg-base-200 py-2 pl-2 pr-5 active:bg-base-300"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
        <Icon name="plus" size={20} color={colors.primaryContent} />
      </View>
      <Text className="shrink font-sans-bold">{t('books.new')}</Text>
    </Pressable>
  );
}

/** "Mit liv" som eksempel, så en ny bruger kan se, hvor bogen kommer til at stå. */
export function ExampleTile({ width }: { width: number }) {
  const { t } = useI18n();
  const tablet = useTablet();
  return (
    <View
      accessible
      accessibilityLabel={spoken(t('continue.example.badge'), [t('continue.example.title'), t('continue.example.lead')])}
      style={{ width }}
      className="gap-2.5"
    >
      <View className={`${TILE} justify-end bg-base-200 pb-3 md:pb-[16px]`}>
        <View className="opacity-60">
          <Cover title={t('continue.example.title')} cover="cream" width={tablet ? 140 : 104} />
        </View>
      </View>
      <View className="gap-0.5 opacity-60">
        <Text className="font-sans-bold text-[17px] leading-[23px]">{t('continue.example.title')}</Text>
        <Lines text={t('continue.example.lead')} />
      </View>
      <View className="absolute left-1.5 top-4 h-9 justify-center rounded-field border border-base-300 bg-base-100 px-3">
        <Label>{t('continue.example.badge')}</Label>
      </View>
    </View>
  );
}
