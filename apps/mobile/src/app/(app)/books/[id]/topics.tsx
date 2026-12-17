import { useLocalSearchParams } from 'expo-router';
import { TopicsScreen } from '../../../../features/answers/topics-screen';

export default function Topics() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TopicsScreen id={id} />;
}
