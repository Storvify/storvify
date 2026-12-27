import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { VerifyCode } from '../auth/verify-code';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { Sheet } from '../ui/sheet';
import { Text } from '../ui/text';
import { ErrorToast } from '../ui/toast';

// Kundens egen mail i stedet for Apples skjulte adresse, i to trin: mailen, så
// koden fra den, som ChangeEmailDialog i apps/app. Supabase skifter først
// mailen, når koden passer. Kontoen logger stadig ind med Apple.
export function EmailSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit() {
    const address = email.trim().toLowerCase();
    setError(null);
    if (address === user.email?.toLowerCase()) return setError(t('changeEmail.errorSame'));
    setPending(true);
    const { error } = await supabase.auth.updateUser({ email: address });
    setPending(false);
    if (!error) return setSentTo(address);
    setError(
      t(
        error.code === 'email_exists'
          ? 'changeEmail.errorTaken'
          : error.code === 'over_email_send_rate_limit'
            ? 'changeEmail.errorRate'
            : 'verify.errorGeneric',
      ),
    );
  }

  return (
    <Sheet
      onClose={onClose}
      header={sentTo ? null : <Text variant="h3" accessibilityRole="header">{t('changeEmail.hiddenTitle')}</Text>}
    >
      {(close) => (
        <ScrollView keyboardShouldPersistTaps="handled" className="shrink grow-0" contentContainerClassName="gap-4 px-6 pb-4 pt-2">
          {sentTo ? (
            <VerifyCode email={sentTo} type="email_change" onBack={() => setSentTo(null)} onVerified={close} />
          ) : (
            <>
              <Text muted>{t('changeEmail.hiddenLead')}</Text>
              <Field label={t('settings.email')} kind="email" value={email} onChangeText={setEmail} />
              {error ? <ErrorToast message={error} onClose={() => setError(null)} /> : null}
              <Button
                label={t(pending ? 'changeEmail.submitting' : 'changeEmail.submit')}
                loading={pending}
                disabled={!email.includes('@')}
                onPress={() => void submit()}
              />
            </>
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}
