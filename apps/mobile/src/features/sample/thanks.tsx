import { bookPath, type Book } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { BookCover } from '../../components/book/book-cover';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

/**
 * Bogen er købt (Thanks i webbens sample.tsx). Appen ved det først, når
 * webhooken har markeret bogen betalt, så her er der intet at vente på.
 * "Åbn bogen" går til bogens trin, når det er hentet igen.
 */
export function Thanks({ id, book }: { id: string; book: Book }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <ScrollView contentContainerClassName="gap-6 px-4 pb-10 pt-3">
      <BookCover title={book.title} cover={book.coverColor} />
      <View accessibilityLiveRegion="polite" className="gap-3">
        <Text variant="label" muted>
          {t('sample.thanksEyebrow')}
        </Text>
        <Text variant="h1" accessibilityRole="header">
          {t('sample.thanksTitle')}
        </Text>
        <View className="mt-2 gap-3">
          {(['sample.received', 'sample.unlocked'] as const).map((key) => (
            <View key={key} className="flex-row items-center gap-3">
              <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
                <Icon name="check" size={16} color={colors.primaryContent} />
              </View>
              <Text className="flex-1">{t(key)}</Text>
            </View>
          ))}
        </View>
        <Text muted>{t('sample.writingRest')}</Text>
        <View className="flex-row gap-2.5">
          <View className="pt-0.5">
            <Icon name="mail" size={18} />
          </View>
          <Text variant="bodySm" muted className="flex-1">
            {t('sample.receiptSent')}
          </Text>
        </View>
      </View>
      <Button
        icon="book"
        label={t('sample.open')}
        loading={book.progress.stage === 'sample'}
        onPress={() => router.replace(bookPath(id) as Href)}
        className="min-h-14"
      />
    </ScrollView>
  );
}
