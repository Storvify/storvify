import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { canBuy } from './store';

// Det, købet af ens egen bog (buy-screen) og betalingen for en andens
// (pay-screen) har til fælles.

export function BackBar({ label, disabled }: { label: string; disabled: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="flex-row px-2 pb-1">
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => router.back()}
        className="min-h-12 shrink flex-row items-center gap-1 rounded-field pl-2 pr-4 active:bg-base-200"
      >
        <Icon name="chevronLeft" size={24} />
        <Text className="shrink font-sans-medium">{label}</Text>
      </Pressable>
    </View>
  );
}

/** Bogen, prisens linjer og det, der skal betales. */
export function Summary({
  title,
  lines,
  due,
  money,
  onTerms,
}: {
  title: string;
  lines: (readonly [label: string, amount: string])[];
  due: number;
  money: (amount: number) => string;
  onTerms: () => void;
}) {
  const { t } = useI18n();
  return (
    <View className="gap-3 rounded-box border border-base-300 bg-base-200 p-5">
      <Text className="font-sans-bold">{title}</Text>
      {lines.map(([label, amount]) => (
        <Line key={label} label={label}>
          {amount}
        </Line>
      ))}
      <View className="h-px bg-base-300" />
      <Line label={t('buy.due')} strong>
        {money(due)}
      </Line>
      <Text variant="bodySm" muted>
        {due > 0 ? t('buy.vatAmount', { vat: money(Math.round(due / 5)) }) : t('buy.vat')}
      </Text>
      <Text variant="bodySm" muted>
        {t('buy.termsBefore')}{' '}
        <Text variant="bodySm" accessibilityRole="link" className="underline" onPress={onTerms}>
          {t('buy.termsLink')}
        </Text>
        {t('buy.termsAfter')}
      </Text>
    </View>
  );
}

/**
 * Teksten om fortrydelsesretten og "Betal". Gavekortet kan altid betale det
 * hele; kun penge (charges) kræver butikkens ja.
 */
export function PayPart({
  label,
  charges,
  ready,
  busy,
  onTerms,
  onPay,
}: {
  label: string;
  charges: boolean;
  ready: boolean;
  busy: boolean;
  onTerms: () => void;
  onPay: () => void;
}) {
  const { t } = useI18n();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    void canBuy().then(setAllowed, () => setAllowed(false));
  }, []);
  if (charges && allowed === false) {
    return <Alert message={t(Platform.OS === 'ios' ? 'mobile.buy.update' : 'mobile.buy.unavailable')} />;
  }
  return (
    <>
      <Text variant="bodySm" muted>
        {t('buy.waiver')}
      </Text>
      <Pressable accessibilityRole="link" onPress={onTerms} className="min-h-11 justify-center self-start">
        <Text variant="bodySm" className="underline">
          {t('buy.waiverLink')}
        </Text>
      </Pressable>
      <Button
        label={label}
        loading={busy || (charges && (allowed === null || !ready))}
        onPress={onPay}
        className="min-h-14"
      />
    </>
  );
}

function Line({ label, strong = false, children }: { label: string; strong?: boolean; children: ReactNode }) {
  const weight = strong ? 'font-sans-bold' : '';
  return (
    <View className="flex-row justify-between gap-3">
      <Text className={`flex-1 ${weight}`}>{label}</Text>
      <Text className={weight}>{children}</Text>
    </View>
  );
}
