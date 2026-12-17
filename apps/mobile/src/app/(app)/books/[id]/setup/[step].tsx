import { useLocalSearchParams } from 'expo-router';
import { ExistingBookSetup } from '../../../../../components/setup/setup-flow';

// Opsætningen af en bog, som en ældre app oprettede efter bogtypen.
export default function Screen() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  return <ExistingBookSetup id={id} step={step} />;
}
