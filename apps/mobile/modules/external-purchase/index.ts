import { requireNativeModule } from 'expo';

export const ExternalPurchase = requireNativeModule<{
  isEligible(): Promise<boolean>;
  showNotice(): Promise<boolean>;
  token(): Promise<string | null>;
}>('ExternalPurchase');
