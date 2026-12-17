import { factYear, inDoubt, type Fact } from '@storvify/shared';
import { ScrollView, View } from 'react-native';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

/**
 * Livet i årstal: tidspunkterne med et årstal, sorteret, med resten af
 * tidspunktet under. Det, vi er i tvivl om, har en koral prik og et
 * spørgsmålstegn. Er der flere år, end der er plads til, swiper man vandret.
 */
export function Timeline({ facts }: { facts: Fact[] }) {
  const { t } = useI18n();
  const { textScale } = useTheme();
  const points = facts
    .filter((fact) => fact.kind === 'time')
    .map((fact) => ({ fact, year: factYear(fact.value) }))
    .filter((point): point is { fact: Fact; year: number } => point.year !== null)
    .sort((a, b) => a.year - b.year);
  if (points.length < 2) return null;

  return (
    <View className="rounded-box border border-base-300 pb-3 pt-4">
      <Text variant="label" muted accessibilityRole="header" className="mb-3 px-5">
        {t('facts.timeline')}
      </Text>
      <ScrollView horizontal contentContainerClassName="px-5 pb-3">
        {points.map(({ fact, year }) => {
          const doubt = inDoubt(fact);
          // Resten af tidspunktet, fx "Sommeren", når det siger mere end årstallet.
          const rest = fact.value.trim() === String(year) ? null : fact.value;
          return (
            <View key={fact.id} accessible style={{ width: 136 * textScale }} className="gap-2">
              <View className="h-4 flex-row items-center">
                <View className={`rounded-full ${doubt ? 'h-3.5 w-3.5 bg-secondary' : 'h-3 w-3 bg-primary'}`} />
                <View className="h-0.5 flex-1 bg-base-300" />
              </View>
              <View className="pr-3">
                <Text className="font-sans-bold">
                  {year}
                  {doubt ? '?' : ''}
                </Text>
                {rest ? (
                  <Text variant="bodySm" muted>
                    {rest}
                  </Text>
                ) : null}
                {fact.detail ? (
                  <Text variant="bodySm" muted>
                    {fact.detail}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
