import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { Icon } from '../icons';
import { Text } from '../ui/text';

// Rammen om login, opret konto og glemt adgangskode: tilbage øverst, og
// tastaturet skubber formularen op i stedet for at dække den.
export function AuthScreen({ children, onBack }: { children: ReactNode; onBack?: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
        contentContainerClassName="flex-grow gap-6 px-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="h-12 justify-center">
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('flow.back')}
              onPress={onBack}
              hitSlop={8}
              className="-ml-3 h-12 w-12 items-center justify-center rounded-full active:bg-base-200"
            >
              <Icon name="chevronLeft" size={28} />
            </Pressable>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// "eller" mellem mail og Google/Apple.
export function OrDivider() {
  const { t } = useI18n();
  return (
    <View className="flex-row items-center gap-4">
      <View className="h-px flex-1 bg-base-300" />
      <Text muted>{t('mobile.auth.or')}</Text>
      <View className="h-px flex-1 bg-base-300" />
    </View>
  );
}
