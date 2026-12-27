import { useLocalSearchParams } from 'expo-router';
import { PayScreen } from '../../../../features/buy/pay-screen';

// En voksen betaler for en andens bog (features/buy).
export default function Pay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PayScreen key={id} id={id} />;
}
