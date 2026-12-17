import { useLocalSearchParams } from 'expo-router';
import { TopicScreen } from '../../../../../features/answers/topic-screen';

export default function AnswerTopic() {
  const { id, topic } = useLocalSearchParams<{ id: string; topic: string }>();
  return <TopicScreen id={id} topicKey={topic} />;
}
