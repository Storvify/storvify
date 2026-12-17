import { PASSWORD_MIN_LENGTH } from '@storvify/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthScreen } from '../../components/auth/auth-screen';
import { ProviderButtons } from '../../components/auth/provider-buttons';
import { VerifyCode } from '../../components/auth/verify-code';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Text } from '../../components/ui/text';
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
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function signUp() {
    const address = email.trim();
    setError(null);
    // Supabase afviser også en for kort adgangskode, men så kommer der ingen kode.
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH }));
      return;
    }
    setPending(true);
    const { error } = await supabase.auth.signUp({ email: address, password, options: { data: { locale } } });
    setPending(false);
    if (error) {
      setError(t(error.code === 'weak_password' ? 'signup.errorWeakPassword' : 'signup.errorGeneric'));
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
    <AuthScreen>
      <View className="gap-2">
        <Text variant="h1">{t('signup.title')}</Text>
        <Text variant="lead" muted>
          {t('signup.lead')}
        </Text>
      </View>
      <ProviderButtons onError={setError} />
      <Text variant="label" muted>
        {t('login.or')}
      </Text>
      <Field label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
      <View className="gap-1">
        <Field label={t('signup.password')} kind="newPassword" value={password} onChangeText={setPassword} />
        <Text variant="bodySm" muted>
          {t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}
        </Text>
      </View>
      {error ? <Alert message={error} /> : null}
      <Button label={pending ? t('signup.submitting') : t('signup.submit')} loading={pending} onPress={signUp} />
      <View className="items-center gap-1">
        <Text muted>{t('signup.haveAccount')}</Text>
        <Button variant="ghost" label={t('signup.toLogin')} onPress={() => router.dismissTo({ pathname: '/login', params: { email } })} />
      </View>
    </AuthScreen>
  );
}
