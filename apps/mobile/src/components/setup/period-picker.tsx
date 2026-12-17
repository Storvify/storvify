import { bookMinutes, bookPages, OWN_PERIOD, OWN_PERIOD_MINUTES, type BookTopics } from '@storvify/shared';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import type { IconName } from '../icons';
import { Field } from '../ui/field';
import { Text } from '../ui/text';
import { ChoiceCard } from './choice-card';

// Et ikon pr. periode. En periode, appen ikke kender endnu, får en bog.
const icons: Record<string, IconName> = {
  childhood: 'toy',
  teens: 'music',
  love: 'heart',
  work: 'briefcase',
  parenthood: 'baby',
  [OWN_PERIOD]: 'pencil',
};

// Emnetrinnet, når bogen handler om én periode (Ét kapitel fra version 3),
// som apps/app på mobil: perioderne som kort med kun titlen, til sidst "Din
// egen periode" med et felt til navnet, og bogen i tal under listen.
export function PeriodPicker({
  periods,
  fixed,
  value,
  name,
  onChange,
  onName,
  templateId,
}: {
  periods: BookTopics['topics'];
  fixed: BookTopics['fixed'];
  value: string | null;
  name: string;
  onChange: (value: string) => void;
  onName: (name: string) => void;
  templateId: string;
}) {
  const { t } = useI18n();
  const numbers = [
    t('flow.period.pages', { pages: bookPages(templateId) }),
    t('flow.period.chapters', { count: fixed.length + 1 }),
    t('flow.period.minutes', { minutes: Math.round(bookMinutes(templateId)) }),
  ];

  return (
    <View className="gap-4">
      <View accessibilityRole="radiogroup" accessibilityLabel={t('flow.period.title')} className="gap-2.5">
        {periods.map((period) => (
          <ChoiceCard
            key={period.key}
            icon={icons[period.key] ?? 'book'}
            title={period.title}
            checked={period.key === value}
            onPress={() => onChange(period.key)}
          />
        ))}
        <ChoiceCard
          icon="pencil"
          title={t('flow.period.own.title')}
          text={t('flow.period.own.text', { minutes: OWN_PERIOD_MINUTES })}
          checked={value === OWN_PERIOD}
          onPress={() => onChange(OWN_PERIOD)}
        >
          <Field
            label={t('flow.period.own.label')}
            value={name}
            onChangeText={onName}
            placeholder={t('flow.period.own.placeholder')}
          />
        </ChoiceCard>
      </View>
      <View accessibilityLabel={t('flow.period.numbers')} className="flex-row flex-wrap gap-2">
        {numbers.map((number) => (
          <View key={number} className="rounded-full bg-base-200 px-2.5 py-1">
            <Text className="font-sans text-[13px] leading-[18px]">{number}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
