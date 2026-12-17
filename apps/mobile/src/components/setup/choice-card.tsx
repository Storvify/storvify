import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from '../icons';
import { Text } from '../ui/text';

// Kanten på det valgte kort (border-selected i apps/app): primær i lys, en
// lysere kant i mørk, hvor primærfarven forsvinder på fladen.
export function useSelectedBorder() {
  const { scheme } = useTheme();
  return scheme === 'dark' ? 'border-base-content/45' : 'border-primary';
}

// Fluebenet i en cirkel, som bogtyper, perioder og emner viser, når de er valgt.
export function CheckCircle({ checked, locked = false }: { checked: boolean; locked?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      className={`h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full ${checked ? 'bg-primary' : `border-[1.5px] ${locked ? 'border-base-content/25' : 'border-base-content/60'}`}`}
    >
      {checked ? <Icon name="check" size={16} color={colors.primaryContent} /> : null}
    </View>
  );
}

// Et valg i opsætningen (bogtype eller periode) som apps/app: ikon i en
// cirkel, der bliver farvet, når kortet er valgt. `children` står under
// kortet, når det er valgt (punkterne om bogtypen, feltet til periodens navn).
export function ChoiceCard({
  icon,
  title,
  text,
  checked,
  onPress,
  children,
}: {
  icon: IconName;
  title: string;
  text?: string;
  checked: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const selected = useSelectedBorder();
  return (
    <View className={`rounded-box border-2 bg-base-200 ${checked ? selected : 'border-base-300'}`}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked }}
        accessibilityLabel={text ? `${title}. ${text}` : title}
        onPress={onPress}
        className="flex-row items-center gap-3.5 p-4"
      >
        <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-full ${checked ? 'bg-primary' : 'bg-base-100'}`}>
          <Icon name={icon} size={22} color={checked ? colors.primaryContent : undefined} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="font-sans-bold text-[18px] leading-[24px]">{title}</Text>
          {text ? (
            <Text variant="bodySm" muted>
              {text}
            </Text>
          ) : null}
        </View>
        <CheckCircle checked={checked} />
      </Pressable>
      {checked && children ? <View className="px-4 pb-4">{children}</View> : null}
    </View>
  );
}
