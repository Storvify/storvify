import { ExternalPurchase } from '../../../modules/external-purchase';
import type { StoreAnswer } from './store';

// Under udvikling har appen ikke Apples tilladelse, så beskeden springes over.
export const canBuy = async (): Promise<boolean> => __DEV__ || ExternalPurchase.isEligible();

export async function askStore(): Promise<StoreAnswer> {
  if (__DEV__ && !(await ExternalPurchase.isEligible())) return { go: true, store: null, token: null };
  if (!(await ExternalPurchase.showNotice())) return { go: false };
  return { go: true, store: 'apple', token: await ExternalPurchase.token() };
}
