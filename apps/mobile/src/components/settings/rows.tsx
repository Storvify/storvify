import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../ui/text';

// Byggestenene i indstillinger, som apps/app (pages/account/settings.tsx) på mobilbredde.

/** Rammen om en sektions rækker. Første række har ingen streg over sig. */
export function Card({ children }: { children: ReactNode }) {
  return <View className="rounded-[20px] border border-base-300 px-4">{children}</View>;
}

/** En række med overskrift og hjælpetekst. first fjerner stregen øverst. */
export function Row({ label, hint, first = false, children }: { label: string; hint: string; first?: boolean; children?: ReactNode }) {
  return (
    <View className={`min-h-[72px] flex-row items-center gap-3 py-4 ${first ? '' : 'border-t border-base-300'}`}>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-bold">{label}</Text>
        <Text variant="bodySm" muted>
          {hint}
        </Text>
      </View>
      {children}
    </View>
  );
}

export function RowButton({
  label,
  onPress,
  disabled = false,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-11 shrink-0 items-center justify-center rounded-field bg-base-200 px-5 active:bg-base-300 ${disabled ? 'opacity-60' : ''}`}
    >
      <Text variant="bodySm" className="font-sans-bold">
        {label}
      </Text>
    </Pressable>
  );
}

/** Tænd/sluk. Slukket er en kontur, så tilstanden ikke kun vises med farve. */
export function Switch({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={6}
      className="h-11 w-16 shrink-0 items-center justify-center"
    >
      {on ? (
        <View className="h-8 w-14 flex-row items-center justify-end rounded-2xl bg-primary px-1">
          <View className="h-6 w-6 rounded-full bg-primary-content" />
        </View>
      ) : (
        <View className="h-8 w-14 flex-row items-center rounded-2xl border-2 border-primary px-1">
          <View className="h-5 w-5 rounded-full bg-primary" />
        </View>
      )}
    </Pressable>
  );
}

/** Ét valg blandt få (tekststørrelse, tema, sprog). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row rounded-field border border-base-300 p-1">
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => onChange(option.value)}
            className={`min-h-11 flex-1 items-center justify-center rounded-field px-2.5 ${checked ? 'bg-primary' : ''}`}
          >
            <Text variant="bodySm" numberOfLines={1} adjustsFontSizeToFit className={checked ? 'font-sans-bold text-primary-content' : 'font-sans-medium'}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
