import { useLocalSearchParams } from 'expo-router';
import { AnswersScreen } from '../../../../../features/answers/answers-screen';

export default function Answers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnswersScreen id={id} />;
}
