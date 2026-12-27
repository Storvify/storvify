import { SUPPORT_EMAIL } from '@storvify/shared';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { Button } from '../ui/button';
import { Text } from '../ui/text';

const SECTIONS = ['when', 'included', 'allowed', 'deleted', 'regret'] as const;

/** Hvad man siger ja til, når en bog gives videre. Samme som handover-details.tsx på web. */
export function HandoverDetails({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  return (
    <>
      {SECTIONS.map((section) => (
        <View key={section} className="gap-1">
          <Text accessibilityRole="header" className="font-sans-bold">
            {t(`handoverDetails.${section}`)}
          </Text>
          <Text>{t(`handoverDetails.${section}Text`, { email: SUPPORT_EMAIL })}</Text>
        </View>
      ))}
      <Button label={t('handover.back')} onPress={onBack} />
    </>
  );
}
