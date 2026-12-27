import { useChooseOwnVoice, useChooseTextOnly } from '@storvify/api-client';
import { bookPath, type AppTextKey, type SampleVoice } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { pause } from '../player';

/**
 * Stemmen vælges ved afspilleren og gemmes først her ved købet, så brugeren
 * kan skifte frit. Så åbner betalingen (features/buy), hvor længden vælges. En
 * gavebog er betalt og åbnes i stedet.
 */
export function useBuy(id: string, voice: SampleVoice, gift: boolean) {
  const chooseOwn = useChooseOwnVoice(id);
  const chooseStock = useChooseTextOnly(id);
  const choice = voice === 'own' ? chooseOwn : chooseStock;
  const error: AppTextKey | null = choice.isError ? 'voice.error' : null;

  function next() {
    if (gift) return router.replace(bookPath(id) as Href);
    // Ellers læser bogen videre i baggrunden under betalingen.
    pause();
    router.push(bookPath(id, 'buy') as Href);
  }

  return {
    busy: chooseOwn.isPending || chooseStock.isPending,
    error,
    submit: () => {
      // Ida eller Mads sendes med, så oplæsningen bruger den valgte stemme.
      if (voice === 'own') chooseOwn.mutate(undefined, { onSuccess: next });
      else chooseStock.mutate(voice, { onSuccess: next });
    },
  };
}
