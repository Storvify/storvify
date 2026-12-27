import { clock } from '@storvify/shared';
import { View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

// Den store tæller under optagelse. Nunito (h1), hvor tallene er lige brede, så
// den ikke rykker sig. Skriftens kolon sidder lavt, så det løftes til midten.
export function ClockText({ seconds, size, line }: { seconds: number; size: number; line: number }) {
  const { textScale } = useTheme();
  const time = clock(seconds);
  const className = `text-[${size}px] leading-[${line}px]`;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={time} className="flex-row">
      {time.split(/(:)/).map((part, i) => (
        <Text
          key={i}
          variant="h1"
          className={className}
          style={part === ':' ? { transform: [{ translateY: -size * textScale * 0.07 }] } : undefined}
        >
          {part}
        </Text>
      ))}
    </View>
  );
}
