import { queryKeys, useBookSample } from '@storvify/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

// Webhooken kommer normalt på få sekunder. Er bogen ikke betalt efter
// SLOW_MS, siger arket det, så ingen står og venter uden at vide hvorfor.
const SLOW_MS = 30_000;
// Når bogen er betalt, lukker arket selv efter CLOSE_MS, og overblikket bag
// det viser skrivningen.
const CLOSE_MS = 6_000;

/**
 * Tak for købet, oven på overblikket (app/(app)/books/[id]/story.tsx), når
 * bogen er købt på web (webbens PaidDialog). Trinene får først flueben, når
 * webhooken har markeret bogen betalt. Arket kan altid lukkes, så ingen sidder
 * fast i en ventetid; overblikket bag det viser, hvor langt bogen er.
 */
export function PaidSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h1" accessibilityRole="header">
          {t('sample.thanksTitle')}
        </Text>
      }
    >
      {(close) => <Steps id={id} close={close} />}
    </Sheet>
  );
}

function Steps({ id, close }: { id: string; close: () => void }) {
  const { t } = useI18n();
  const sample = useBookSample(id, { awaitingPayment: true });
  const paid = sample.data?.paid ?? false;
  const queryClient = useQueryClient();
  const [slow, setSlow] = useState(false);

  // Kan smagsprøven ikke hentes, er der intet at vente på. Overblikket viser
  // selv fejlen.
  useEffect(() => {
    if (sample.error) close();
  }, [sample.error, close]);

  useEffect(() => {
    if (paid) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [paid]);

  // Betalt: bogens trin skifter til skrivningen, og arket lukker selv.
  useEffect(() => {
    if (!paid) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    const timer = setTimeout(close, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [paid, id, queryClient, close]);

  return (
    <View className="gap-5 px-6 pb-6 pt-4">
      <View accessibilityLiveRegion="polite" className="gap-3">
        <Step done={paid}>{t('sample.received')}</Step>
        <Step done={paid}>{t('sample.receiptSent')}</Step>
        <Step done={paid}>{t('sample.writingStarted')}</Step>
      </View>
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
      {paid ? <Button icon="pencil" label={t('sample.follow')} onPress={close} className="min-h-14" /> : null}
    </View>
  );
}

function Step({ done, children }: { done: boolean; children: ReactNode }) {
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
