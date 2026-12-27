import { handleURLCallback } from '@stripe/stripe-react-native';

// Stripe kommer tilbage fra MobilePay på storvify://stripe-redirect. Null
// betyder, at appen bliver på den skærm, den står på (betalingen).
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (!path.includes('stripe-redirect')) return path;
  try {
    await handleURLCallback(path);
  } catch {
    // Webhooken afgør, om der er betalt, så en fejl her må ikke vælte appen.
  }
  return null;
}
