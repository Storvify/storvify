import { OTP_LENGTH, OTP_RESEND_SECONDS } from '@storvify/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { Text } from '../ui/text';
import { ErrorToast } from '../ui/toast';

// Kodetrinnet efter opret konto, efter login med en mail, der ikke er bekræftet
// endnu (signup), når adgangskoden er glemt (recovery), og når mailen skiftes fra
// indstillinger (email_change, koden går til den nye mail), som på web
// (apps/app components/auth/verify-code). Koden er lige sendt, når trinnet vises.
// Passer koden, giver Supabase en session, og _layout skifter ruten.
// Fra indstillinger skifter ruten ikke, så der kaldes onVerified.
export function VerifyCode({
  email,
  type,
  onBack,
  onVerified,
}: {
  email: string;
  type: 'signup' | 'recovery' | 'email_change';
  onBack: () => void;
  onVerified?: () => void;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(OTP_RESEND_SECONDS);

  useEffect(() => {
    if (cooldown === 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function verify(token: string) {
    setError(null);
    setNotice(null);
    setPending('verify');
    const { error } = await supabase.auth.verifyOtp({ email, token, type });
    // Ved succes skifter sessionen ruten; knappen forbliver optaget.
    if (!error) return onVerified?.();
    setError(t(error.code === 'otp_expired' ? 'verify.errorCode' : 'verify.errorGeneric'));
    setCode('');
    setPending(null);
  }

  function onChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(digits);
    // Hele koden er tastet eller indsat: bekræft uden et ekstra tryk.
    if (digits.length === OTP_LENGTH && pending === null) void verify(digits);
  }

  async function resend() {
    setError(null);
    setNotice(null);
    setPending('resend');
    // resend kender ikke recovery; en ny nulstilling sender en ny kode.
    const { error } =
      type === 'recovery' ? await supabase.auth.resetPasswordForEmail(email) : await supabase.auth.resend({ type, email });
    setPending(null);
    if (error) {
      setError(t('verify.errorGeneric'));
      return;
    }
    setNotice(t('verify.resent'));
    setCooldown(OTP_RESEND_SECONDS);
  }

  const busy = pending !== null;

  return (
    <>
      <View className="gap-2">
        <Text variant="h1">{t('verify.title')}</Text>
        <Text variant="lead" muted>
          {t('verify.lead', { length: OTP_LENGTH })}
        </Text>
        <Text variant="lead" className="font-sans-medium">
          {email}
        </Text>
      </View>
      <Field label={t('verify.code')} kind="code" value={code} onChangeText={onChange} />
      {error ? <ErrorToast message={error} /> : null}
      {notice && !error ? <Text>{notice}</Text> : null}
      <Button
        label={pending === 'verify' ? t('verify.verifying') : t('verify.submit')}
        loading={pending === 'verify'}
        disabled={busy || code.length < OTP_LENGTH}
        onPress={() => void verify(code)}
      />
      <View className="flex-row items-center justify-between gap-4">
        <Button variant="ghost" label={t('verify.changeEmail')} disabled={busy} onPress={onBack} />
        {cooldown > 0 ? (
          <Text muted className="tabular-nums">
            {t('verify.resendIn', { seconds: cooldown })}
          </Text>
        ) : (
          <Button variant="ghost" label={t('verify.resend')} loading={pending === 'resend'} disabled={busy} onPress={resend} />
        )}
      </View>
    </>
  );
}
