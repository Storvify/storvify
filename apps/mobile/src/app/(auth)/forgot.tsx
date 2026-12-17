import { PASSWORD_MIN_LENGTH } from '@storvify/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AuthScreen } from '../../components/auth/auth-screen';
import { VerifyCode } from '../../components/auth/verify-code';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';

// Glemt adgangskode i tre trin, som på web: mail, kode, ny adgangskode. Koden
// giver en session, men _layout holder brugeren her (recovering), til den nye
// adgangskode er gemt. Supabase svarer ens, uanset om mailen har en konto.
export default function Forgot() {
  const { session, finishRecovery } = useSession();
  const { t } = useI18n();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const address = email.trim();
    setError(null);
    setPending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(address);
    setPending(false);
    if (error) {
      setError(t('verify.errorGeneric'));
      return;
    }
    setSentTo(address);
  }

  async function save() {
    setError(null);
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (error) {
      setError(
        t(
          error.code === 'same_password'
            ? 'newPassword.errorSame'
            : error.code === 'weak_password'
              ? 'signup.errorWeakPassword'
              : 'verify.errorGeneric',
        ),
      );
      return;
    }
    // Åbner appen (Stack.Protected i _layout).
    finishRecovery();
  }

  if (session) {
    return (
      <AuthScreen>
        <View className="gap-2">
          <Text variant="h1">{t('newPassword.title')}</Text>
          <Text variant="lead" muted>
            {t('newPassword.lead')}
          </Text>
        </View>
        <View className="gap-1">
          <Field label={t('newPassword.password')} kind="newPassword" value={password} onChangeText={setPassword} />
          <Text variant="bodySm" muted>
            {t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}
          </Text>
        </View>
        {error ? <Alert message={error} /> : null}
        <Button label={pending ? t('newPassword.submitting') : t('newPassword.submit')} loading={pending} onPress={save} />
      </AuthScreen>
    );
  }

  if (sentTo) {
    return (
      <AuthScreen>
        <VerifyCode email={sentTo} type="recovery" onBack={() => setSentTo(null)} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <View className="gap-2">
        <Text variant="h1">{t('forgot.title')}</Text>
        <Text variant="lead" muted>
          {t('forgot.lead')}
        </Text>
      </View>
      <Field label={t('login.email')} kind="email" value={email} onChangeText={setEmail} placeholder={t('login.emailPlaceholder')} />
      {error ? <Alert message={error} /> : null}
      <Button label={pending ? t('forgot.submitting') : t('forgot.submit')} loading={pending} onPress={send} />
      <Button variant="ghost" label={t('forgot.back')} disabled={pending} onPress={() => router.back()} />
    </AuthScreen>
  );
}
