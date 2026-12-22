import { useLocalSearchParams } from 'expo-router';
import { BuyScreen } from '../../../../features/buy/buy-screen';

// Købet i appen (features/buy).
export default function Buy() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BuyScreen key={id} id={id} />;
}
