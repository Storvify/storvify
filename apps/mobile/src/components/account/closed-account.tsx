import { hasStatus, useReopenAccount } from '@storvify/api-client';
import { accountDeletionDate } from '@storvify/shared';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { signOut } from '../../lib/session';
import { Cover } from '../book/book-cover';
import { Button } from '../ui/button';
import { Logo } from '../ui/logo';
import { Text } from '../ui/text';
import { ErrorToast } from '../ui/toast';
import { usePageGutter } from '../../lib/tablet';

/**
 * Den eneste skærm for en lukket konto (docs/DOMAIN.md, "Sletning af konto"). Når
 * den er genåbnet, er closedAt væk fra profilen, og (app)/_layout viser appen.
 */
export function ClosedAccount({ userId, closedAt }: { userId: string; closedAt: string }) {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(480);
  const reopen = useReopenAccount(userId);
  const date = accountDeletionDate(closedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <ScrollView
      contentContainerClassName="flex-grow items-center gap-10 px-6"
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16, ...gutter }}
    >
      <Logo height={32} />
      <View className="grow items-center justify-center gap-10">
        <ClosedBooks />
        <View className="gap-3">
          <Text variant="h1" accessibilityRole="header" className="text-center">
            {t('closedAccount.title')}
          </Text>
          <Text variant="lead" muted className="text-center">
            {t('closedAccount.text', { date })}
          </Text>
        </View>
      </View>
      <View className="gap-2 self-stretch">
        {reopen.isError ? (
          <ErrorToast message={t(hasStatus(reopen.error, 410) ? 'closedAccount.gone' : 'closedAccount.error')} />
        ) : null}
        <Button
          label={t(reopen.isPending ? 'closedAccount.reopening' : 'closedAccount.reopen')}
          loading={reopen.isPending}
          onPress={() => reopen.mutate()}
          className="min-h-14"
        />
        <Button variant="ghost" label={t('logout')} disabled={reopen.isPending} onPress={() => void signOut()} />
      </View>
    </ScrollView>
  );
}

/** Tre lukkede bøger uden titel: brugerens egne kan ikke hentes, mens kontoen er lukket. */
function ClosedBooks() {
  return (
    <View className="h-48 w-72 items-center justify-center">
      <View className="absolute" style={{ transform: [{ translateX: -62 }, { translateY: 8 }, { rotate: '-9deg' }] }}>
        <Cover cover="cream" width={104} />
      </View>
      <View className="absolute" style={{ transform: [{ translateX: 62 }, { translateY: 8 }, { rotate: '9deg' }] }}>
        <Cover cover="coral" width={104} />
      </View>
      <Cover cover="bordeaux" width={128} />
    </View>
  );
}
