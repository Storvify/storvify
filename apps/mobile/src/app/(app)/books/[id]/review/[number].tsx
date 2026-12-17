import { useLocalSearchParams } from 'expo-router';
import { ChapterScreen } from '../../../../../features/review/chapter-screen';

// Ét kapitel i gennemlæsningen. Hvert kapitel starter forfra øverst (key).
export default function Chapter() {
  const { id, number } = useLocalSearchParams<{ id: string; number: string }>();
  return <ChapterScreen key={number} id={id} index={Number(number) - 1} />;
}
