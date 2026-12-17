import { TextInput } from 'react-native';
import { useTheme } from '../../lib/theme';

/**
 * Et tekstfelt, der er lige så højt som teksten, så et langt svar fylder på
 * skærmen i stedet for at rulle inde i en lille kasse. Åbner med tastaturet
 * fremme, og teksten følger tekststørrelsen fra indstillinger.
 */
export function TextArea({
  label,
  value,
  onChangeText,
  placeholder,
  disabled = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const { colors, textScale } = useTheme();
  return (
    <TextInput
      autoFocus
      multiline
      scrollEnabled={false}
      editable={!disabled}
      value={value}
      onChangeText={onChangeText}
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={`${colors.baseContent}99`}
      textAlignVertical="top"
      style={{ fontSize: 18 * textScale, lineHeight: 29 * textScale }}
      className="min-h-28 rounded-input border border-field bg-base-100 px-3 py-3 font-sans text-base-content"
    />
  );
}
