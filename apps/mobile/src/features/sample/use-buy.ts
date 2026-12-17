import { queryKeys, useChooseOwnVoice, useChooseTextOnly } from '@storvify/api-client';
import { bookPath, type AppTextKey, type SampleVoice } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { appUrl } from '../../lib/api';
import { pause } from '../player';

// Så længe spørges der til betalingen, efter brugeren er kommet tilbage til
// appen. Stripes webhook kommer normalt efter få sekunder.
const WAIT_MS = 60_000;

/**
 * Købet sker på web (appUrl). Hver gang appen kommer frem igen, hentes bogen
 * og smagsprøven igen, for bogen kan være betalt imens. bought: brugeren gik
 * til betalingen herfra. waiting: vi er lige kommet tilbage fra den.
 */
export function usePurchase(id: string) {
  const queryClient = useQueryClient();
  const [bought, setBought] = useState(false);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
      if (!bought) return;
      setWaiting(true);
      clearTimeout(timer);
      timer = setTimeout(() => setWaiting(false), WAIT_MS);
    });
    return () => {
      subscription.remove();
      clearTimeout(timer);
    };
  }, [id, bought, queryClient]);

  return { bought, waiting, leave: () => setBought(true) };
}

/**
 * Stemmen vælges ved afspilleren og gemmes først her ved købet, så brugeren
 * kan skifte frit. Så åbner betalingssiden på web, hvor længden vælges. En
 * gavebog er betalt og åbnes i stedet.
 */
export function useBuy(id: string, voice: SampleVoice, gift: boolean, onLeave: () => void) {
  const chooseOwn = useChooseOwnVoice(id);
  const chooseStock = useChooseTextOnly(id);
  const [blocked, setBlocked] = useState(false);
  const choice = voice === 'own' ? chooseOwn : chooseStock;
  const error: AppTextKey | null = choice.isError ? 'voice.error' : blocked ? 'sample.checkoutError' : null;

  function next() {
    if (gift) return router.replace(bookPath(id) as Href);
    // Ellers læser bogen videre i baggrunden under betalingen.
    pause();
    onLeave();
    Linking.openURL(`${appUrl}${bookPath(id, 'buy')}`).catch(() => setBlocked(true));
  }

  return {
    busy: chooseOwn.isPending || chooseStock.isPending,
    error,
    submit: () => {
      setBlocked(false);
      // Ida eller Mads sendes med, så oplæsningen bruger den valgte stemme.
      if (voice === 'own') chooseOwn.mutate(undefined, { onSuccess: next });
      else chooseStock.mutate(voice, { onSuccess: next });
    },
  };
}
