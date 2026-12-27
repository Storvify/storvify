import { tokens } from '@storvify/shared';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AuthScreen } from '../../components/auth/auth-screen';
import { Button } from '../../components/ui/button';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { themeVars } from '../../lib/theme';
import { useTablet } from '../../lib/tablet';

const shade = tokens.colors.light.primary;

// Forsiden, når man ikke er logget ind: opret en konto eller log ind. Billedet er
// det samme som på webbens login (apps/app/public/auth.jpg), beskåret til
// telefonen, og toner ud i bordeaux. Skærmen er mørk i begge temaer.
export default function Start() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  // Med meget stor tekst når teksten op over ansigterne, så er billedet mørkt hele vejen.
  const largeText = useWindowDimensions().fontScale > 1.4;
  const text = (
    <View className="gap-3">
      <Text variant="h1" accessibilityRole="header" maxFontSizeMultiplier={1.5} className="text-[34px] leading-[40px]">
        {t('mobile.start.title')}
      </Text>
      <Text maxFontSizeMultiplier={2}>{t('mobile.start.lead')}</Text>
    </View>
  );
  const signup = <Button label={t('login.toSignup')} className="min-h-[56px]" onPress={() => router.push('/signup')} />;
  // På en tablet står den som login: teksten til venstre og billedet til højre.
  if (useTablet()) {
    return (
      <AuthScreen>
        {text}
        <View className="gap-3">
          {signup}
          <Button variant="soft" label={t('mobile.start.haveAccount')} className="min-h-[56px]" onPress={() => router.push('/login')} />
        </View>
      </AuthScreen>
    );
  }
  return (
    <View style={[themeVars.dark, { backgroundColor: shade }]} className="flex-1">
      {/* Skærmen ligger under login, så den må kun styre statuslinjen, når den ses. */}
      {focused ? <StatusBar style="light" /> : null}
      {/* eslint-disable-next-line @typescript-eslint/no-require-imports */}
      <Image source={require('../../../assets/start.jpg')} accessible={false} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="start-fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={shade} stopOpacity={largeText ? 0.8 : 0.5} />
              <Stop offset="0.22" stopColor={shade} stopOpacity={largeText ? 0.8 : 0} />
              <Stop offset="0.42" stopColor={shade} stopOpacity={largeText ? 0.8 : 0} />
              <Stop offset="0.66" stopColor={shade} stopOpacity={0.9} />
              <Stop offset="0.82" stopColor={shade} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#start-fade)" />
        </Svg>
      </View>
      <ScrollView
        bounces={false}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}
        contentContainerClassName="flex-grow justify-between gap-12 px-6"
      >
        <View className="items-center">
          <Logo tone="cream" />
        </View>
        <View className="gap-7">
          {text}
          <View className="gap-3">
            {signup}
            <View className="rounded-field bg-base-content/20">
              <Button variant="ghost" label={t('mobile.start.haveAccount')} className="min-h-[56px]" onPress={() => router.push('/login')} />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
