import { bookPath, type Book } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { BookCover } from '../../components/book/book-cover';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

// Webhooken kommer normalt på få sekunder. Er bogen ikke låst op efter
// SLOW_UNLOCK_MS, siger skærmen det og viser vejen til biblioteket.
const SLOW_UNLOCK_MS = 30_000;

/**
 * Bogen er købt (Thanks i webbens sample.tsx). Alle skridt står der fra
 * start, og dem, der venter på webhooken, snurrer, til bogen er betalt.
 * "Åbn bogen" kommer først, når den er betalt, for før sender bogens trin
 * tilbage til købet. Den går til bogens trin, når det er hentet igen.
 */
export function Thanks({ id, book, paid }: { id: string; book: Book; paid: boolean }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (paid) return;
    const timer = setTimeout(() => setSlow(true), SLOW_UNLOCK_MS);
    return () => clearTimeout(timer);
  }, [paid]);
  return (
    <ScrollView contentContainerClassName="gap-6 px-4 pb-10 pt-3">
      <BookCover title={book.title} cover={book.coverColor} />
      <View accessibilityLiveRegion="polite" className="gap-3">
        <Text variant="h1" accessibilityRole="header">
          {t('sample.thanksTitle')}
        </Text>
        <View className="mt-2 gap-3">
          <ThanksStep done>{t('sample.received')}</ThanksStep>
          <ThanksStep done={paid}>{t('sample.writingStarted')}</ThanksStep>
          <ThanksStep done={paid}>{t('sample.receiptSent')}</ThanksStep>
        </View>
      </View>
      {/* Bogens trin viser først den betalte bog, når webhooken er kommet,
          så boksen peger på biblioteket. */}
      {slow && !paid ? (
        <View className="gap-1 rounded-box border border-base-300 p-4">
          <View className="flex-row items-center gap-3">
            <Icon name="clock" size={20} />
            <Text className="flex-1 font-sans-medium">{t('sample.slowTitle')}</Text>
          </View>
          <Text variant="bodySm" muted className="pl-8">
            {t('sample.slowLead')}
          </Text>
          <Button
            variant="soft"
            label={t('nav.toLibrary')}
            onPress={() => router.dismissTo('/')}
            className="ml-8 mt-2 self-start"
          />
        </View>
      ) : null}
      {paid ? (
        <Button
          icon="book"
          label={t('sample.open')}
          loading={book.progress.stage === 'sample'}
          onPress={() => router.replace(bookPath(id) as Href)}
          className="min-h-14"
        />
      ) : null}
    </ScrollView>
  );
}

function ThanksStep({ done, children }: { done: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      {done ? (
        <View className="h-7 w-7 items-center justify-center rounded-full bg-primary">
          <Icon name="check" size={16} color={colors.primaryContent} />
        </View>
      ) : (
        <View className="h-7 w-7 items-center justify-center">
          <ActivityIndicator size="small" color={colors.baseContent} />
        </View>
      )}
      <Text className="flex-1">{children}</Text>
    </View>
  );
}
