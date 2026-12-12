import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/button';

// iOS: Apples egen knap og native login (krav i App Store). Supabase tjekker,
// at id-tokenets nonce er hash'en af det rå nonce, vi sender med.
// Android: Apple findes ikke native, så login sker i browseren med PKCE og
// kommer tilbage på storvify://auth.
export function AppleButton({ onError }: { onError: (message: string) => void }) {
  const { t } = useI18n();
  const { scheme } = useTheme();

  async function signInIos() {
    try {
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
      if (!credential.identityToken) throw new Error('Intet id-token fra Apple');
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: rawNonce });
      if (error) throw error;
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      onError(t('login.errorGeneric'));
    }
  }

  async function signInAndroid() {
    try {
      const redirectTo = Linking.createURL('auth');
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo, skipBrowserRedirect: true } });
      if (error || !data.url) throw error ?? new Error('Ingen login-url fra Supabase');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code !== 'string') throw new Error('Ingen kode i redirect');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    } catch {
      onError(t('login.errorGeneric'));
    }
  }

  if (Platform.OS === 'ios') {
    return (
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={32}
        style={{ height: 48 }}
        onPress={signInIos}
      />
    );
  }
  return <Button variant="soft" icon="apple" label={t('login.apple')} onPress={signInAndroid} />;
}
