import { useLocalSearchParams } from 'expo-router';
import { SampleScreen } from '../../../../features/sample/sample-screen';

// Smagsprøven og købet (features/sample).
export default function Sample() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SampleScreen key={id} id={id} />;
}
