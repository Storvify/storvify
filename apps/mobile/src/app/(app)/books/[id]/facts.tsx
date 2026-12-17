import { useLocalSearchParams } from 'expo-router';
import { FactsScreen } from '../../../../features/facts/facts-screen';

export default function Facts() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FactsScreen id={id} />;
}
