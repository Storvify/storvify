import { View } from 'react-native';
import { AppleButton } from './apple-button';
import { GoogleButton } from './google-button';

// Apple og Google på både login og opret konto, som på web (#35).
export function ProviderButtons({ onError }: { onError: (message: string) => void }) {
  return (
    <View className="gap-3">
      <AppleButton onError={onError} />
      <GoogleButton onError={onError} />
    </View>
  );
}
