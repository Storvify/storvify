import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { LegalSheet, type LegalSheetDoc } from '../legal-sheet';
import { Text } from '../ui/text';

// Foden på login og opret konto, som i apps/app's AuthShell: årstal og links,
// ingen accept. Vilkårene accepteres med "Fortsæt" på velkomsten (docs/DOMAIN.md).
// mt-auto skubber den ned i bunden, når formularen ikke fylder skærmen.
export function LegalNotice() {
  const { t } = useI18n();
  const [doc, setDoc] = useState<LegalSheetDoc | null>(null);
  return (
    <>
      <View className="mt-auto flex-row flex-wrap justify-center gap-x-5 gap-y-1 pt-6">
        <Text variant="bodySm" muted>© {new Date().getFullYear()} Storvify</Text>
        <Text variant="bodySm" muted accessibilityRole="link" className="underline" onPress={() => setDoc('privacy')}>
          {t('auth.privacy')}
        </Text>
        <Text variant="bodySm" muted accessibilityRole="link" className="underline" onPress={() => setDoc('terms')}>
          {t('auth.terms')}
        </Text>
      </View>
      <LegalSheet doc={doc} onClose={() => setDoc(null)} />
    </>
  );
}
