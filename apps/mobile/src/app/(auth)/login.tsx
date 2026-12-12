import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { AppleButton } from '../../components/auth/apple-button';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { supabase } from '../../lib/supabase';

export default function Login() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setPending(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPending(false);
    // Sessionen skifter ruten af sig selv (Stack.Protected i _layout).
    if (error) setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-6 px-4 py-16" keyboardShouldPersistTaps="handled">
        <Logo />
        <View className="gap-2">
          <Text variant="h1">{t('login.title')}</Text>
          <Text variant="lead" muted>{t('login.lead')}</Text>
        </View>
        <AppleButton onError={setError} />
        <Text variant="label" muted>{t('login.or')}</Text>
        <Field label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
        <Field label={t('login.password')} kind="password" value={password} onChangeText={setPassword} />
        {error ? <Alert message={error} /> : null}
        <Button label={pending ? t('login.submitting') : t('login.submit')} loading={pending} onPress={signIn} />
        {/* Nulstilling sker på web, indtil mobilen selv kan. */}
        <Button variant="ghost" label={t('login.forgot')} onPress={() => Linking.openURL(`${appUrl}/login`)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
