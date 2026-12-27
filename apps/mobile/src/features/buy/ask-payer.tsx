import { hasStatus, useChangePayerRequest, usePayerRequest } from '@storvify/api-client';
import { AskPayerSchema } from '@storvify/shared';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';

/**
 * Er man under 18, kan en voksen betale (docs/DOMAIN.md, "En voksen betaler").
 * Mailen skrives i et ark. Bagefter står der, hvem der er spurgt.
 */
export function AskPayer({ id, pages }: { id: string; pages: number }) {
  const { t } = useI18n();
  const { data } = usePayerRequest(id);
  const { withdraw } = useChangePayerRequest(id);
  const [asking, setAsking] = useState(false);
  if (!data) return null;
  const { request } = data;

  if (request && !request.declined) {
    return (
      <View className="gap-3 rounded-box bg-base-200 p-5">
        <View className="gap-1">
          <Text className="font-sans-bold">{t('payer.sent', { email: request.email })}</Text>
          <Text>{t('payer.sentLead')}</Text>
        </View>
        {withdraw.isError ? <ErrorToast message={t('invite.acceptError')} /> : null}
        <Button
          variant="ghost"
          label={t('payer.withdraw')}
          loading={withdraw.isPending}
          onPress={() => withdraw.mutate()}
          className="-ml-6 self-start"
        />
      </View>
    );
  }
  return (
    <>
      {request ? <Text>{t('payer.declined', { email: request.email })}</Text> : null}
      <Button variant="soft" icon="mail" label={t('payer.askTitle')} onPress={() => setAsking(true)} className="min-h-14" />
      {asking ? <AskSheet id={id} pages={pages} onClose={() => setAsking(false)} /> : null}
    </>
  );
}

function AskSheet({ id, pages, onClose }: { id: string; pages: number; onClose: () => void }) {
  const { t } = useI18n();
  const { ask } = useChangePayerRequest(id);
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);

  function send(close: () => void) {
    const parsed = AskPayerSchema.safeParse({ email, pages });
    setInvalid(!parsed.success);
    if (parsed.success) ask.mutate(parsed.data, { onSuccess: close });
  }

  const error = invalid
    ? t('family.invalidEmail')
    : hasStatus(ask.error, 400)
      ? t('payer.ownEmail')
      : hasStatus(ask.error, 429)
        ? t('payer.tooMany')
        : ask.isError
          ? t('payer.sendError')
          : undefined;
  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h3" accessibilityRole="header">
          {t('payer.askTitle')}
        </Text>
      }
    >
      {(close) => (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 px-6 pb-6 pt-2">
          <Text>{t('payer.askLead')}</Text>
          <Field kind="email" label={t('payer.email')} value={email} onChangeText={setEmail} error={error} />
          <Button label={t('payer.send')} loading={ask.isPending} onPress={() => send(close)} className="min-h-14" />
        </ScrollView>
      )}
    </Sheet>
  );
}
