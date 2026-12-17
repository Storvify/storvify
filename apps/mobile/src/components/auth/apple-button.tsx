import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { signInWithBrowser } from '../../lib/oauth';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/button';

// iOS: Apples egen knap og native login (krav i App Store). Supabase tjekker,
// at id-tokenets nonce er hash'en af det rå nonce, vi sender med.
// Android: Apple findes ikke native, så login sker i browseren (lib/oauth).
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
      // Apple sender kun navnet første gang, og det er ikke i id-tokenet. Gem
      // det, så velkomsten kan foreslå fornavnet. Fejler det, skriver brugeren selv.
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
      if (fullName) await supabase.auth.updateUser({ data: { full_name: fullName } });
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      onError(t('login.errorGeneric'));
    }
  }

  async function signInAndroid() {
    try {
      await signInWithBrowser('apple');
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
        style={{ height: 56 }}
        onPress={signInIos}
      />
    );
  }
  return <Button variant="soft" className="min-h-[56px]" icon="apple" label={t('login.apple')} onPress={signInAndroid} />;
}
