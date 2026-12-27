import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { Icon } from '../icons';
import { Logo } from '../ui/logo';
import { Text } from '../ui/text';
import { useTablet } from '../../lib/tablet';

// Rammen om login, opret konto og glemt adgangskode: tilbage øverst, og
// tastaturet skubber formularen op i stedet for at dække den. På en tablet står
// formularen i venstre halvdel med billedet i højre, som AuthShell på web
// (samme billede, beskåret til højkant). `footer` står i bunden.
export function AuthScreen({ children, footer, onBack }: { children: ReactNode; footer?: ReactNode; onBack?: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const split = useTablet();
  return (
    <View className="flex-1 flex-row">
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + (split ? 12 : 0), paddingBottom: insets.bottom + 24 }}
          contentContainerClassName={`flex-grow gap-6 ${split ? 'px-8' : 'px-6'}`}
          keyboardShouldPersistTaps="handled"
        >
          <View className="h-12 flex-row items-center gap-1">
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
            {split ? <Logo height={32} /> : null}
          </View>
          <View className={`flex-grow gap-6 ${split ? 'w-full max-w-md justify-center self-center' : ''}`}>{children}</View>
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
      {split ? (
        <View className="flex-1 pr-3" style={{ paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }}>
          <View className="flex-1 overflow-hidden rounded-box">
            {/* eslint-disable-next-line @typescript-eslint/no-require-imports */}
            <Image source={require('../../../assets/auth-tablet.jpg')} accessible={false} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
          </View>
        </View>
      ) : null}
    </View>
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
