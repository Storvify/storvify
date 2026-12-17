import { legal, storyConsent, type LegalDoc } from '@storvify/shared';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../i18n/i18n';
import { themeVars, useTheme } from '../lib/theme';
import { Button } from './ui/button';
import { Text } from './ui/text';

export type LegalSheetDoc = LegalDoc | 'storyConsent';

// Vilkår, privatliv eller samtykket til fortællingen som ark over velkomsten,
// med samme tekster som LegalModal i apps/app. På iOS er det et pageSheet, der
// kan trækkes ned; Androids tilbageknap lukker det.
export function LegalSheet({ doc, onClose }: { doc: LegalSheetDoc | null; onClose: () => void }) {
  const { locale, t } = useI18n();
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const content = doc === 'storyConsent' ? storyConsent[locale] : doc ? legal[locale][doc] : null;

  return (
    <Modal visible={!!content} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {content ? (
        // Modalen ligger uden for temaets View i roden, så farverne sættes igen.
        <View style={themeVars[palette]} className="flex-1 bg-base-100">
          <ScrollView contentContainerClassName="gap-6 px-6 pt-8 pb-6">
            <View className="gap-1">
              <Text variant="h1" accessibilityRole="header">{content.title}</Text>
              <Text variant="bodySm" muted>{content.updated}</Text>
            </View>
            {content.sections.map((section) => (
              <View key={section.heading} className="gap-2">
                <Text className="font-sans-bold">{section.heading}</Text>
                {section.body.map((paragraph) => (
                  <Text key={paragraph} muted>{paragraph}</Text>
                ))}
              </View>
            ))}
          </ScrollView>
          <View className="border-t border-base-300 px-6 pt-4" style={{ paddingBottom: insets.bottom + 16 }}>
            <Button label={t('legal.done')} onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Modal>
  );
}
