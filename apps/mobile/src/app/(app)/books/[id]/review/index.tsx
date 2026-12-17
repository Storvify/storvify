import { useLocalSearchParams } from 'expo-router';
import { ReviewScreen } from '../../../../../features/review/review-screen';

// Gennemlæsningen: bogens kapitler og "Godkend bogen".
export default function Review() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReviewScreen id={id} />;
}
