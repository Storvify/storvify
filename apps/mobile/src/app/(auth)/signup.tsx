import { isExistingAccount, PASSWORD_MIN_LENGTH } from '@storvify/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, View, type TextInput } from 'react-native';
import { AuthScreen, OrDivider } from '../../components/auth/auth-screen';
import { LegalNotice } from '../../components/auth/legal-notice';
import { ProviderButtons } from '../../components/auth/provider-buttons';
import { VerifyCode } from '../../components/auth/verify-code';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';

// Opret konto med Google, Apple eller mail og adgangskode, som på web. Med mail
// sender Supabase en kode, og kodetrinnet vises. Sproget sendes med som
// user_metadata, så mailen kommer på brugerens sprog.
export default function Signup() {
  const { t, locale } = useI18n();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Mailen har allerede en konto: arket tilbyder login i stedet for kodetrinnet.
  const [exists, setExists] = useState<string | null>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Sat af "Brug en anden mail", så fokus kommer i feltet, når arket er lukket.
  const refocus = useRef(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  // Først når arket er væk, kan mailfeltet få fokus.
  useEffect(() => {
    if (exists || !refocus.current) return;
    refocus.current = false;
    emailRef.current?.focus();
  }, [exists]);

  async function signUp() {
    const address = email.trim();
    setError(null);
    // Supabase afviser også en for kort adgangskode, men så kommer der ingen kode.
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH }));
      return;
    }
    setPending(true);
    const { data, error } = await supabase.auth.signUp({ email: address, password, options: { data: { locale } } });
    setPending(false);
    if (error) {
      setError(t(error.code === 'weak_password' ? 'signup.errorWeakPassword' : 'signup.errorGeneric'));
      return;
    }
    // Kontoen findes allerede: Supabase sender ingen kode, så vis login i stedet.
    if (isExistingAccount(data.user)) {
      // Ellers giver iOS fokus tilbage til adgangskoden, når arket lukker.
      Keyboard.dismiss();
      setExists(address);
      return;
    }
    setSentTo(address);
  }

  if (sentTo) {
    return (
      <AuthScreen>
        <VerifyCode email={sentTo} type="signup" onBack={() => setSentTo(null)} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen onBack={() => router.back()} footer={<LegalNotice />}>
      <View className="gap-2">
        <Text variant="h1">{t('signup.title')}</Text>
        <Text variant="lead" muted>
          {t('signup.lead')}
        </Text>
      </View>
      <Field inputRef={emailRef} label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
      <View className="gap-1">
        <Field label={t('signup.password')} kind="newPassword" value={password} onChangeText={setPassword} />
        <Text variant="bodySm" muted>
          {t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}
        </Text>
      </View>
      {error ? <ErrorToast message={error} onClose={() => setError(null)} /> : null}
      <Button label={pending ? t('signup.submitting') : t('signup.submit')} loading={pending} className="min-h-[56px]" onPress={signUp} />
      <OrDivider />
      <ProviderButtons onError={setError} />
      {exists ? (
        <Sheet
          onClose={() => {
            setExists(null);
          }}
          header={
            <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[32px]">
              {t('signup.exists.title')}
            </Text>
          }
        >
          {(close) => (
            <View className="gap-3 px-6 pb-6 pt-3">
              <Text muted>{t('signup.exists.text', { email: exists })}</Text>
              <Button
                label={t('signup.toLogin')}
                className="mt-3 min-h-[56px]"
                onPress={() => {
                  setExists(null);
                  router.push({ pathname: '/login', params: { email: exists } });
                }}
              />
              <Button
                variant="ghost"
                label={t('signup.exists.otherEmail')}
                onPress={() => {
                  refocus.current = true;
                  close();
                }}
              />
            </View>
          )}
        </Sheet>
      ) : null}
    </AuthScreen>
  );
}
