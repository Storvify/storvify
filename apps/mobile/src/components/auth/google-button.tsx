import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { ENV } from 'varlock/env';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { Button } from '../ui/button';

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

  return <Button variant="soft" className="min-h-[56px]" icon="google" label={t('login.google')} onPress={signIn} />;
}
