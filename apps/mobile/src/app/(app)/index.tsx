import { useBooks } from '@storvify/api-client';
import { bookCardSubtitle } from '@storvify/shared';
import { FlatList, Linking, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from '../../components/ui/alert';
import { BookCard } from '../../components/ui/book-card';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { supabase } from '../../lib/supabase';

export default function Library() {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { data: books, isPending, error, refetch, isRefetching } = useBooks();

  // Brugeren skal altid ende på login. Fejler et globalt log ud (fx uden net),
  // rydder vi sessionen på enheden i stedet.
  async function signOut() {
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) await supabase.auth.signOut({ scope: 'local' });
    } catch {
      await supabase.auth.signOut({ scope: 'local' });
    }
  }

  if (isPending) return <Loading label={t('library.loading')} />;

  return (
    <FlatList
      data={books ?? []}
      keyExtractor={(book) => book.id}
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
      contentContainerClassName="gap-4 px-4"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
      ListHeaderComponent={
        <View className="gap-4 pb-2">
          <Text variant="h1">{t('books.title')}</Text>
          {error ? <Alert message={t('library.error')} /> : null}
        </View>
      }
      ListEmptyComponent={
        error ? undefined : (
          <EmptyState
            title={t('mobile.libraryEmpty.title')}
            text={t('mobile.libraryEmpty.text')}
            actionLabel={t('mobile.libraryEmpty.action')}
            onAction={() => Linking.openURL(appUrl)}
          />
        )
      }
      // Et tryk på en bog gør intet endnu (spec: "Skærme").
      renderItem={({ item }) => <BookCard title={item.title} subtitle={bookCardSubtitle(item, t, locale)} />}
      ListFooterComponent={<Button variant="ghost" icon="logOut" label={t('logout')} onPress={signOut} className="mt-4" />}
    />
  );
}
