import { useBook } from '@storvify/api-client';
import { currentStagePath } from '@storvify/shared';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { View } from 'react-native';
import { Button } from '../../../../components/ui/button';
import { Loading } from '../../../../components/ui/loading';
import { Text } from '../../../../components/ui/text';
import { useI18n } from '../../../../i18n/i18n';

// Indgangen til en bog: sender videre til skærmen for bogens aktuelle trin
// (currentStagePath), som BookEntry i apps/app. Kender appen ikke trinnet, er
// den ældre end api'en, og brugeren bedes opdatere.
export default function BookEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);

  if (isPending) return <Loading />;
  if (error) return <Redirect href="/" />;
  const path = currentStagePath(book);
  if (path) return <Redirect href={path as Href} />;

  return (
    <View className="flex-1 justify-center gap-3 px-4">
      <Text variant="h1">{t('book.updateApp.title')}</Text>
      <Text muted>{t('book.updateApp.lead')}</Text>
      <Button label={t('nav.toLibrary')} onPress={() => router.replace('/')} className="mt-4" />
    </View>
  );
}
