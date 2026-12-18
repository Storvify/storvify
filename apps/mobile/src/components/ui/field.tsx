import { useState, type ComponentRef, type Ref } from 'react';
import { TextInput, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Text } from './text';

// Felter har en kant og 12px hjørner, så de ikke ligner knapper. Mindst 16px
// tekst (her 17), og fokus er en mørk kant, som i apps/app (components/ui/field.ts).
const kinds = {
  email: { keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress', autoCapitalize: 'none', autoCorrect: false },
  password: { secureTextEntry: true, autoComplete: 'current-password', textContentType: 'password', autoCapitalize: 'none' },
  givenName: { autoComplete: 'given-name', textContentType: 'givenName', autoCapitalize: 'words' },
  newPassword: { secureTextEntry: true, autoComplete: 'new-password', textContentType: 'newPassword', autoCapitalize: 'none' },
  code: { keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode' },
  text: {},
} as const;

export function Field({
  label,
  value,
  onChangeText,
  error,
  kind = 'text',
  placeholder,
  inputRef,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  kind?: keyof typeof kinds;
  placeholder?: string;
  // Så skærmen kan sætte fokus i feltet.
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const { colors, textScale } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? 'border-error' : focused ? 'border-base-content' : 'border-field';
  return (
    <View className="gap-2">
      <Text variant="body" className="font-sans-bold">
        {label}
      </Text>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={`${colors.baseContent}99`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
        style={{ fontSize: 17 * textScale }}
        className={`min-h-12 rounded-input border bg-base-100 px-3 font-sans text-base-content ${border} ${focused ? 'border-2' : ''}`}
        {...kinds[kind]}
      />
      {error ? (
        <Text variant="bodySm" className="text-error">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
