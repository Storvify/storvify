import { useLocalSearchParams } from 'expo-router';
import { NewBookSetup } from '../../../../components/setup/setup-flow';

// Opsætningen af en ny bog, på et trin. Bogtypen står i ?type=, til bogen oprettes.
export default function Screen() {
  const { step, type } = useLocalSearchParams<{ step?: string; type?: string }>();
  return <NewBookSetup step={step} type={type} />;
}
