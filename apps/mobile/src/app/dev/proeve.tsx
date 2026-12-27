import { ApiClientProvider, queryKeys } from '@storvify/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { AskPayer } from '../../features/buy/ask-payer';
import { PayScreen } from '../../features/buy/pay-screen';
import { FirstBookCard, PayableCard } from '../../features/library/continue-card';

const never = () => new Promise(() => {});
const api = new Proxy({}, { get: () => new Proxy({}, { get: () => never }) }) as never;
const id = 'b1';
export default function Proeve() {
  const { s = 'pay' } = useLocalSearchParams<{ s: string }>();
  const book = { id, title: 'Idas bog', coverColor: 'bordeaux', locale: 'da', fromName: 'Ida', pages: 20, basePrice: { amount: 24900, currency: 'dkk' }, paid: s === 'thanks', paymentPending: false } as const;
  const c = useMemo(() => {
    const q = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    q.setQueryData(queryKeys.payers.book(id), book);
    q.setQueryData(queryKeys.payers.request(id), { request: s === 'ask' ? null : { email: 'far@example.com', pages: 20, sentAt: '', declined: s === 'declined' } });
    return q;
  }, [s]);
  return (
    <ApiClientProvider client={api}><QueryClientProvider client={c}>
      {s === 'pay' || s === 'thanks' ? <PayScreen id={id} /> : (
        <ScrollView className="flex-1 bg-base-100" contentContainerClassName="gap-6 px-4 pt-20">
          {s === 'home' ? <><PayableCard book={book} /><FirstBookCard /></> : <View className="gap-3"><AskPayer id={id} pages={20} /></View>}
        </ScrollView>
      )}
    </QueryClientProvider></ApiClientProvider>
  );
}
