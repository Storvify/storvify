import { tokens, type Theme } from '@storvify/shared';
import { Pressable, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { useI18n } from '../../i18n/i18n';
import { Icon } from '../icons';
import { Text } from '../ui/text';

// System, Lys og Mørk med et billede af hver, som ThemePicker i apps/app.
// System viser begge halvdele, fordi det følger telefonen.

const themes = [
  { value: 'system', label: 'settings.themeSystem' },
  { value: 'light', label: 'settings.themeLight' },
  { value: 'dark', label: 'settings.themeDark' },
] as const;

// Et lille billede af appen i temaet, i temaets egne farver, uanset hvilket
// tema siden står i.
function Screen({ scheme }: { scheme: 'light' | 'dark' }) {
  const colors = tokens.colors[scheme];
  return (
    <>
      <Rect width={120} height={90} fill={colors.base100} />
      <Circle cx={15} cy={15} r={4} fill={colors.secondary} />
      <Rect x={23} y={12} width={33} height={6} rx={3} fill={colors.baseContent} opacity={0.7} />
      <Rect x={11} y={24} width={98} height={46} rx={6} fill={colors.base200} />
      <Rect x={20} y={39} width={60} height={6} rx={3} fill={colors.baseContent} opacity={0.7} />
      <Rect x={20} y={50} width={40} height={6} rx={3} fill={colors.baseContent} opacity={0.3} />
      <Rect x={60} y={74} width={49} height={8} rx={4} fill={colors.primary} />
    </>
  );
}

export function ThemePicker({ value, onChange }: { value: Theme; onChange: (theme: Theme) => void }) {
  const { t } = useI18n();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.theme.title')} className="flex-row gap-2">
      {themes.map(({ value: option, label }) => {
        const checked = value === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            accessibilityLabel={t(label)}
            onPress={() => onChange(option)}
            className={`flex-1 gap-2.5 rounded-[18px] p-2 ${checked ? 'bg-base-200' : ''}`}
          >
            <View className="aspect-[4/3] overflow-hidden rounded-input border border-base-300">
              <Svg width="100%" height="100%" viewBox="0 0 120 90">
                <Screen scheme={option === 'dark' ? 'dark' : 'light'} />
                {option === 'system' ? (
                  <>
                    <Defs>
                      <ClipPath id="system-dark">
                        <Path d="M120,0V90H0Z" />
                      </ClipPath>
                    </Defs>
                    <G clipPath="url(#system-dark)">
                      <Screen scheme="dark" />
                    </G>
                  </>
                ) : null}
              </Svg>
            </View>
            <View className="flex-row items-center justify-center gap-1.5">
              {checked ? <Icon name="check" size={16} /> : null}
              <Text variant="bodySm" numberOfLines={1} className={checked ? 'font-sans-bold' : 'font-sans-medium'}>
                {t(label)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
