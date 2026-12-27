import { queryKeys, useAppPayment } from '@storvify/api-client';
import { bookPath, type AppTextKey } from '@storvify/shared';
import { PaymentSheetError, useStripe } from '@stripe/stripe-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Sentry } from '../../lib/sentry';
import { useTheme } from '../../lib/theme';
import { askStore } from './store';

/**
 * Betalingen: butikkens besked, ordren i api'en og Stripes ark. Går den
 * igennem, viser overblikket takken og venter på webhooken; kun den markerer
 * bogen betalt. Med onPaid bliver man på skærmen (en voksen, der har betalt for
 * en andens bog og ikke kan åbne den).
 */
export function usePayment(id: string, onPaid?: () => void) {
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { mutateAsync } = useAppPayment(id);
  const { scheme, colors } = useTheme();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppTextKey | null>(null);

  // Smagsprøven tages af stakken, så "tilbage" ikke viser købet igen.
  function thanks() {
    if (onPaid) return onPaid();
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(id) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
    router.dismissTo('/');
    router.push(`${bookPath(id, 'story')}?paid=1` as Href);
  }

  async function pay({ pages, useCredit, due }: { pages: number; useCredit: boolean; due: number }) {
    setBusy(true);
    setError(null);
    try {
      // Dækker gavekortet det hele, er der intet salg at spørge butikken om.
      const answer = due > 0 ? await askStore() : { go: true as const, store: null, token: null };
      if (!answer.go) return;
      const payment = await mutateAsync({
        pages,
        useCredit,
        waiveWithdrawal: true,
        store: answer.store,
        storeToken: answer.token,
      });
      if (payment.paid) return thanks();
      const opened = await initPaymentSheet({
        merchantDisplayName: 'Storvify',
        paymentIntentClientSecret: payment.clientSecret!,
        returnURL: 'storvify://stripe-redirect',
        googlePay: { merchantCountryCode: 'DK', testEnv: __DEV__ },
        style: scheme === 'dark' ? 'alwaysDark' : 'alwaysLight',
        appearance: { colors: { primary: colors.primary } },
      });
      if (opened.error) throw new Error(opened.error.message);
      const result = await presentPaymentSheet();
      if (!result.error) return thanks();
      // Brugeren lukkede arket: intet er sket, og der er ingen fejl at vise.
      if (result.error.code !== PaymentSheetError.Canceled) setError('mobile.buy.failed');
    } catch (err) {
      Sentry.captureException(err);
      // Er bogen betalt et andet sted imens, sender smagsprøvens svar brugeren videre.
      void queryClient.invalidateQueries({ queryKey: onPaid ? queryKeys.payers.book(id) : queryKeys.books.sample(id) });
      setError('sample.checkoutError');
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, pay };
}
