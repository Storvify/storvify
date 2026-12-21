import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { ENV } from 'varlock/env';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { Icon } from '../icons';
import { PROVIDER_ICON_SIZE, ProviderButton } from './provider-button';

// webClientId giver et id-token, Supabase kan godkende; iosClientId er appens
// egen klient. "Skip nonce checks" er slået til i Supabase, fordi Googles
// iOS-SDK sætter et nonce, vi ikke kender (docs/DEPLOYMENT.md, "Mobilappen").
GoogleSignin.configure({ webClientId: ENV.GOOGLE_WEB_CLIENT_ID, iosClientId: ENV.GOOGLE_IOS_CLIENT_ID });

export function GoogleButton({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();

  async function signIn() {
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      if (response.type !== 'success') return;
      const token = response.data.idToken;
      if (!token) throw new Error('Intet id-token fra Google');
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
      if (error) throw error;
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) return;
      onError(t('login.errorGeneric'));
    }
  }

  // Googles neutrale tema (#F2F2F2, tekst #1F1F1F), uden kant, som reglen om knapper kræver.
  return (
    <ProviderButton
      icon={<Icon name="google" size={PROVIDER_ICON_SIZE} />}
      label={t('login.google')}
      background="#F2F2F2"
      color="#1F1F1F"
      onPress={signIn}
    />
  );
}
