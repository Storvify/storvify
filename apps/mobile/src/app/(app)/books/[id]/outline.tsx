import { useLocalSearchParams } from 'expo-router';
import { OutlineScreen } from '../../../../features/review/outline-screen';

// Dispositionen: valget af bogens form, eller "Prøv igen", når den fejler.
export default function Outline() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OutlineScreen id={id} />;
}
