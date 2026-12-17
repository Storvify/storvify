import { useDeleteBook, useRenameBook, useUpdateBookCover } from '@storvify/api-client';
import { BOOK_TITLE_MAX, BookCoverColorSchema, bookCardSubtitle, type Book, type BookCoverColor } from '@storvify/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Cover } from '../../components/book/book-cover';
import { Icon, type IconName } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { stop, usePlayer } from '../player';
import { isFinished, openBook } from './links';

type Page = 'menu' | 'rename' | 'color' | 'delete';

/**
 * ⋯-menuen på bogkortet (webbens BookMenu og dens dialoger). Alt står i ét
 * ark, der skifter indhold: iOS kan ikke åbne et nyt ark, mens et andet lukker.
 * Kun skaberen kan omdøbe, skifte farve og slette.
 */
export function BookMenu({ book, onClose }: { book: Book; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [page, setPage] = useState<Page>('menu');
  const keyboard = useKeyboardHeight();
  const titles: Record<Page, string> = {
    menu: book.title,
    rename: t('books.rename.title'),
    color: t('books.color.title'),
    delete: t('books.delete.title', { title: book.title }),
  };
  const subtitle = page === 'menu' ? [bookCardSubtitle(book, t, locale)].flat() : page === 'color' ? [t('books.color.hint')] : [];
  return (
    <Sheet
      onClose={onClose}
      header={
        <View className="gap-0.5 pb-3">
          <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-[22px] leading-[28px]">
            {titles[page]}
          </Text>
          {subtitle.length > 0 ? (
            <View className="flex-row flex-wrap gap-x-3">
              {subtitle.map((part) => (
                <Text key={part} variant="bodySm" muted>
                  {part}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      }
    >
      {(close) => (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          alwaysBounceVertical={false}
          className="shrink grow-0"
          contentContainerClassName="px-6 pt-1"
          contentContainerStyle={{ paddingBottom: 16 + keyboard }}
        >
          {page === 'menu' ? <Items book={book} onPage={setPage} onClose={onClose} /> : null}
          {page === 'rename' ? <Rename book={book} close={close} /> : null}
          {page === 'color' ? <CoverColor book={book} close={close} /> : null}
          {page === 'delete' ? <Delete book={book} close={close} /> : null}
        </ScrollView>
      )}
    </Sheet>
  );
}

function Items({ book, onPage, onClose }: { book: Book; onPage: (page: Page) => void; onClose: () => void }) {
  const { t } = useI18n();
  const finished = isFinished(book);
  return (
    <View className="border-t border-base-300 pt-1.5">
      <Item
        icon={finished ? 'book' : 'mic'}
        label={t(finished ? 'books.menu.open' : 'books.menu.continue')}
        onPress={() => {
          onClose();
          openBook(book);
        }}
      />
      {book.role === 'creator' ? (
        <>
          <Item icon="pencil" label={t('books.menu.rename')} onPress={() => onPage('rename')} />
          <Item icon="palette" label={t('books.menu.color')} onPress={() => onPage('color')} />
          <View className="my-1.5 h-px bg-base-300" />
          <Item danger icon="trash" label={t('books.menu.delete')} onPress={() => onPage('delete')} />
        </>
      ) : null}
    </View>
  );
}

function Item({ icon, label, onPress, danger = false }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="-mx-2 min-h-14 flex-row items-center gap-4 rounded-2xl px-2 active:bg-base-200"
    >
      <Icon name={icon} size={24} color={danger ? colors.error : undefined} />
      <Text className={`shrink ${danger ? 'font-sans-bold text-error' : 'font-sans-medium'}`}>{label}</Text>
    </Pressable>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <View className="mt-6 gap-2">{children}</View>;
}

function Rename({ book, close }: { book: Book; close: () => void }) {
  const { t } = useI18n();
  const rename = useRenameBook();
  const [value, setValue] = useState(book.title);
  return (
    <View>
      <Field
        label={t('books.rename.label')}
        value={value}
        // Feltet har intet loft selv, så titlen klippes her.
        onChangeText={(text) => setValue(text.slice(0, BOOK_TITLE_MAX))}
        error={rename.isError ? t('books.rename.error') : undefined}
      />
      <Actions>
        <Button
          label={t(rename.isPending ? 'books.rename.saving' : 'books.rename.save')}
          loading={rename.isPending}
          disabled={!value.trim()}
          onPress={() => rename.mutate({ id: book.id, title: value.trim() }, { onSuccess: close })}
        />
        <Button variant="ghost" label={t('books.rename.cancel')} onPress={close} />
      </Actions>
    </View>
  );
}

// Et tryk på en farve gemmer den med det samme, og arket lukker, når den er gemt.
function CoverColor({ book, close }: { book: Book; close: () => void }) {
  const { t } = useI18n();
  const update = useUpdateBookCover();
  const chosen = update.isPending ? update.variables.coverColor : book.coverColor;
  function choose(coverColor: BookCoverColor) {
    if (coverColor === book.coverColor) close();
    else update.mutate({ id: book.id, coverColor }, { onSuccess: close });
  }
  return (
    <View>
      <View accessibilityRole="radiogroup" className="flex-row gap-2 pt-2">
        {BookCoverColorSchema.options.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={t(`books.color.${color}`)}
            accessibilityState={{ checked: chosen === color, disabled: update.isPending }}
            disabled={update.isPending}
            onPress={() => choose(color)}
            className={`flex-1 items-center gap-2.5 rounded-[18px] px-1 py-4 active:bg-base-200 ${chosen === color ? 'bg-base-200' : ''}`}
          >
            <Cover cover={color} width={68} />
            <View className="flex-row items-center gap-1">
              {chosen === color ? <Icon name="check" size={16} /> : null}
              <Text variant="bodySm" className={`shrink ${chosen === color ? 'font-sans-bold' : 'font-sans-medium'}`}>
                {t(`books.color.${color}`)}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
      {update.isError ? (
        <View className="mt-4">
          <Alert message={t('books.color.error')} />
        </View>
      ) : null}
      <Actions>
        <Button variant="ghost" label={t('books.color.close')} onPress={close} />
      </Actions>
    </View>
  );
}

function Delete({ book, close }: { book: Book; close: () => void }) {
  const { t } = useI18n();
  const remove = useDeleteBook();
  const { source } = usePlayer();
  function confirm() {
    remove.mutate(book.id, {
      onSuccess: () => {
        // En slettet bog skal ikke blive ved med at spille.
        if (source?.kind === 'book' && source.id === book.id) stop();
        close();
      },
    });
  }
  return (
    <View>
      <Text muted>{t('books.delete.text')}</Text>
      {remove.isError ? (
        <View className="mt-4">
          <Alert message={t('books.delete.error')} />
        </View>
      ) : null}
      <Actions>
        <Button
          variant="error"
          icon="trash"
          label={t(remove.isPending ? 'books.delete.deleting' : 'books.delete.confirm')}
          loading={remove.isPending}
          onPress={confirm}
        />
        <Button variant="ghost" label={t('books.delete.cancel')} disabled={remove.isPending} onPress={close} />
      </Actions>
    </View>
  );
}

// Arket står i bunden af en Modal, som iOS ikke selv flytter over tastaturet.
// På Android flytter systemet vinduet.
function useKeyboardHeight() {
  const { bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return Math.max(0, height - bottom);
}
