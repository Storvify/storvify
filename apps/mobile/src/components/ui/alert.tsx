import { View } from 'react-native';
import { Text } from './text';

// En fejl, der bliver på siden: indholdet mangler, eller der hører en knap til.
// Slår en handling fejl, bruges ErrorToast. Kun fejl (designsystemet: success, warning og info er ikke defineret).
// Blød flade, rød kant, i kolonnens fulde bredde. Uden ikon, som kortet siger.
export function Alert({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" className="rounded-box border border-error bg-error/10 px-4 py-3">
      <Text variant="bodySm">{message}</Text>
    </View>
  );
}
