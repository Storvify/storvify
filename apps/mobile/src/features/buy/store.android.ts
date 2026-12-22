import {
  createBillingProgramReportingDetailsAndroid,
  initConnection,
  isBillingProgramAvailableAndroid,
  showAlternativeBillingOnlyInformationDialogAndroid,
} from 'expo-iap';
import type { StoreAnswer } from './store';

const PROGRAM = 'alternative-billing-only';
// Googles svarkode for "OK".
const OK = 0;

export async function canBuy(): Promise<boolean> {
  if (__DEV__) return true;
  try {
    await initConnection({ enableBillingProgramAndroid: PROGRAM });
    return (await isBillingProgramAvailableAndroid(PROGRAM)).isAvailable;
  } catch {
    return false;
  }
}

// Google kræver beskeden før hvert køb og en ny kvittering pr. køb.
export async function askStore(): Promise<StoreAnswer> {
  if (__DEV__) return { go: true, store: null, token: null };
  const { responseCode } = await showAlternativeBillingOnlyInformationDialogAndroid();
  if (responseCode !== OK) return { go: false };
  const { externalTransactionToken } = await createBillingProgramReportingDetailsAndroid(PROGRAM);
  return { go: true, store: 'google', token: externalTransactionToken };
}
