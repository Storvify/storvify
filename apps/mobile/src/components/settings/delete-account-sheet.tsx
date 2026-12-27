import { hasStatus, useCloseAccount, useHandoverOptions, useMyCredit } from '@storvify/api-client';
import { chosenHandovers, formatPrice, handoverReady, heirChoices, type HandoverChoices } from '@storvify/shared';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { signOut, useSession } from '../../lib/session';
import { stop } from '../../features/player';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Sheet } from '../ui/sheet';
import { Text } from '../ui/text';
import { ErrorToast } from '../ui/toast';
import { HandoverChoice } from './handover-choice';
import { HandoverDetails } from './handover-details';

/**
 * Slet konto fra indstillinger (docs/DOMAIN.md, "Sletning af konto"). Viser, hvad
 * der forsvinder, og kræver et flueben. Kontoen lukkes med det samme og kan åbnes
 * igen ved at logge ind inden fristen. Kan familien læse en færdig bog, vælger
 * brugeren først, om den skal gives videre.
 */
export function DeleteAccountSheet({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const credit = useMyCredit(userId).data?.filter(({ amount }) => amount > 0) ?? [];
  const closeAccount = useCloseAccount();
  const { session } = useSession();
  const [understood, setUnderstood] = useState(false);
  const { data: options, isError: optionsFailed } = useHandoverOptions(userId);
  const [changed, setChanged] = useState<HandoverChoices>({});
  // Den, der er valgt i "Del bog", er valgt på forhånd. Fluebenet sættes altid her.
  const choices = { ...heirChoices(options ?? []), ...changed };
  const [consent, setConsent] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [reading, setReading] = useState(false);
  const handovers = chosenHandovers(choices);
  const choosing = !!options?.length && !chosen;
  const lost = [
    ...(handovers.length > 0
      ? [t('deleteAccount.otherAnswers'), t('deleteAccount.otherBooks')]
      : [t('deleteAccount.books'), t('deleteAccount.family')]),
    t('deleteAccount.voice'),
    ...credit.map((money) => t('deleteAccount.credit', { amount: formatPrice(money, locale) })),
  ];

  async function submit() {
    let appleCode: string | undefined;
    // Api'en skal bruge en ny kode fra Apple for at trække "Log ind med Apple" tilbage.
    if (Platform.OS === 'ios' && session?.user.app_metadata.providers?.includes('apple')) {
      try {
        const { authorizationCode } = await AppleAuthentication.signInAsync({ requestedScopes: [] });
        appleCode = authorizationCode ?? undefined;
      } catch (e) {
        // Annulleret: kontoen lukkes ikke. En fejl hos Apple må ikke spærre for sletningen.
        if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      }
    }
    closeAccount.mutate(
      { appleCode, handovers },
      {
        onSuccess: () => {
          stop();
          void signOut();
        },
      },
    );
  }

  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h3" accessibilityRole="header" className="pb-3 font-sans-bold text-[22px] leading-[28px]">
          {t(reading ? 'handoverDetails.title' : 'deleteAccount.title')}
        </Text>
      }
    >
      {(close) => (
        // Nøglen: forklaringen skal begynde øverst.
        <ScrollView key={reading ? 'details' : 'account'} alwaysBounceVertical={false} className="shrink grow-0" contentContainerClassName="gap-5 px-6 pb-4 pt-1">
          {reading ? (
            <HandoverDetails onBack={() => setReading(false)} />
          ) : choosing ? (
            <>
              {options.map((option) => (
                <HandoverChoice
                  key={option.bookId}
                  option={option}
                  choices={choices}
                  onChoose={(toUserId) => setChanged({ ...changed, [option.bookId]: toUserId })}
                />
              ))}
              {handovers.length > 0 ? (
                <Checkbox checked={consent} onChange={setConsent}>
                  <Text className="font-sans-medium">{t('handover.consent')}</Text>
                  <Text
                    variant="bodySm"
                    accessibilityRole="link"
                    onPress={() => setReading(true)}
                    className="py-2 font-sans-medium underline"
                  >
                    {t('handoverDetails.link')}
                  </Text>
                </Checkbox>
              ) : null}
              <View className="gap-2">
                <Button
                  label={t('handover.next')}
                  disabled={!handoverReady(options, choices, consent)}
                  onPress={() => setChosen(true)}
                />
                <Button variant="ghost" label={t('deleteAccount.cancel')} onPress={close} />
              </View>
            </>
          ) : (
            <>
              <Text>{t('deleteAccount.lead')}</Text>
              <View className="gap-2">
                {lost.map((item) => (
                  <View key={item} className="flex-row gap-3">
                    <Text accessibilityElementsHidden importantForAccessibility="no">
                      •
                    </Text>
                    <Text className="flex-1">{item}</Text>
                  </View>
                ))}
              </View>
              <Text variant="bodySm" muted>
                {t('deleteAccount.kept')}
              </Text>
              <Checkbox checked={understood} onChange={setUnderstood}>
                <Text className="font-sans-medium">{t('deleteAccount.confirm')}</Text>
              </Checkbox>
              {optionsFailed ? <Alert message={t('deleteAccount.error')} /> : null}
              {closeAccount.isError ? (
                <ErrorToast message={t(hasStatus(closeAccount.error, 403) ? 'deleteAccount.staff' : 'deleteAccount.error')} />
              ) : null}
              <View className="gap-2">
                <Button
                  variant="error"
                  label={t(closeAccount.isPending ? 'deleteAccount.submitting' : 'deleteAccount.submit')}
                  loading={closeAccount.isPending}
                  disabled={!understood || !options}
                  onPress={() => void submit()}
                />
                <Button variant="ghost" label={t('deleteAccount.cancel')} disabled={closeAccount.isPending} onPress={close} />
              </View>
            </>
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}
