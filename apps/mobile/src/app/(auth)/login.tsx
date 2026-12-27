import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthScreen, OrDivider } from '../../components/auth/auth-screen';
import { LegalNotice } from '../../components/auth/legal-notice';
import { ProviderButtons } from '../../components/auth/provider-buttons';
import { VerifyCode } from '../../components/auth/verify-code';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';

// Login med Google, Apple og mail/adgangskode, som på web. Er mailen ikke
// bekræftet, sendes en ny kode, og kodetrinnet vises. Den indtastede mail følger
// med til glemt adgangskode og til opret konto, som kun tilbydes, når mailen ikke passer.
export default function Login() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noMatch, setNoMatch] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  async function signIn() {
    const address = email.trim();
    setPending(true);
    setError(null);
    setNoMatch(false);
    const { error } = await supabase.auth.signInWithPassword({ email: address, password });
    // Ved succes skifter sessionen ruten (Stack.Protected i _layout).
    if (!error) return;
    setPending(false);
    if (error.code === 'email_not_confirmed') {
      // Den første kode kan være udløbet, så der sendes altid en ny.
      await supabase.auth.resend({ type: 'signup', email: address });
      setUnconfirmed(address);
      return;
    }
    setNoMatch(error.code === 'invalid_credentials');
    setError(t(error.code === 'invalid_credentials' ? 'login.errorCredentials' : 'login.errorGeneric'));
  }

  if (unconfirmed) {
    return (
      <AuthScreen>
        <VerifyCode email={unconfirmed} type="signup" onBack={() => setUnconfirmed(null)} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen onBack={() => router.back()} footer={<LegalNotice />}>
      <View className="gap-2">
        <Text variant="h1">{t('login.title')}</Text>
        <Text variant="lead" muted>
          {t('login.lead')}
        </Text>
      </View>
      <Field label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
      <Field label={t('login.password')} kind="password" value={password} onChangeText={setPassword} />
      <Button
        variant="ghost"
        label={t('login.forgot')}
        disabled={pending}
        className="-my-3 -mr-6 self-end"
        onPress={() => router.push({ pathname: '/forgot', params: { email } })}
      />
      {error ? <ErrorToast message={error} onClose={() => setError(null)} /> : null}
      <Button label={pending ? t('login.submitting') : t('login.submit')} loading={pending} className="min-h-[56px]" onPress={signIn} />
      {/* Under Log ind, så den knap ikke flytter sig, når den her kommer frem. */}
      {noMatch ? (
        <Button variant="soft" label={t('login.signupWithEmail')} onPress={() => router.push({ pathname: '/signup', params: { email } })} />
      ) : null}
      <OrDivider />
      <ProviderButtons onError={setError} />
    </AuthScreen>
  );
}
