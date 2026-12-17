import { TopicGroupSchema, type BookTopics, type TopicMode } from '@storvify/shared';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Icon, type IconName } from '../icons';
import { Text } from '../ui/text';
import { CheckCircle, useSelectedBorder } from './choice-card';

type Topic = BookTopics['topics'][number];

const chapterNumber = (index: number) => String(index + 1).padStart(2, '0');

const modes: { id: TopicMode; icon: IconName }[] = [
  { id: 'custom', icon: 'listChecks' },
  { id: 'suggested', icon: 'compass' },
];

// "Vælg selv" eller "Hjælp mig" som en kontakt i to dele, med hvad den valgte
// måde betyder under. Med `hint` står "Ny" på "Hjælp mig", så man ser, at vi
// også kan vælge.
export function TopicModePicker({
  value,
  onChange,
  hint,
}: {
  value: TopicMode;
  onChange: (value: TopicMode) => void;
  hint: boolean;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View className="gap-3">
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('flow.topics.title')}
        className="flex-row gap-1 rounded-full border border-base-300 bg-base-200 p-1.5"
      >
        {modes.map(({ id, icon }) => {
          const checked = id === value;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => onChange(id)}
              className={`h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full px-3 ${checked ? 'bg-primary' : ''}`}
            >
              <Icon name={icon} size={18} color={checked ? colors.primaryContent : undefined} />
              <Text className={`text-[16px] leading-[22px] ${checked ? 'font-sans-bold text-primary-content' : 'font-sans-medium'}`}>
                {t(`flow.topics.${id}.short`)}
              </Text>
              {hint && id === 'suggested' ? (
                <View className="absolute -right-1 -top-2 rounded-full bg-secondary px-2 py-0.5">
                  <Text className="font-sans-bold text-[12px] leading-[16px] text-secondary-content">{t('flow.topics.new')}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Text variant="bodySm" muted className="px-1">
        {t(`flow.topics.${value}.text`)}
      </Text>
    </View>
  );
}

// Kataloget som afkrydsningskort under den del af livet, de hører til, med
// hovedspørgsmålet. Et emne med svar er låst, og ved det højeste antal kan
// der ikke vælges flere.
export function TopicList({
  topics,
  selected,
  onChange,
  max,
}: {
  topics: Topic[];
  selected: string[];
  onChange: (selected: string[]) => void;
  max: number;
}) {
  const { t } = useI18n();
  const border = useSelectedBorder();
  const full = selected.length >= max;
  const sections = [...TopicGroupSchema.options, null]
    .map((group) => ({ group, topics: topics.filter((topic) => topic.group === group) }))
    .filter((section) => section.topics.length > 0);

  return (
    <View accessibilityLabel={t('topics.legend')} className="gap-7">
      {sections.map(({ group, topics: groupTopics }) => (
        <View key={group ?? 'other'} className="gap-2.5">
          {group ? (
            <Text variant="label" muted className="px-1">
              {t(`topics.group.${group}`)}
            </Text>
          ) : null}
          {groupTopics.map((topic) => {
            const checked = selected.includes(topic.key);
            const locked = topic.answered || (!checked && full);
            return (
              <Pressable
                key={topic.key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled: locked }}
                disabled={locked}
                onPress={() =>
                  onChange(checked ? selected.filter((key) => key !== topic.key) : [...selected, topic.key])
                }
                className={`flex-row items-start gap-3.5 rounded-box border-2 bg-base-200 p-4 ${checked ? border : 'border-base-300'}`}
              >
                <View className="mt-0.5">
                  <CheckCircle checked={checked} locked={locked} />
                </View>
                <View className="flex-1 gap-0.5">
                  <View className="flex-row items-baseline justify-between gap-3">
                    <Text className="flex-1 font-sans-bold text-[18px] leading-[24px]">{topic.title}</Text>
                    {topic.answered ? (
                      <Text variant="bodySm" muted>
                        {t('topics.answered')}
                      </Text>
                    ) : null}
                  </View>
                  <Text variant="bodySm" muted>
                    {topic.question}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// "Hjælp mig på vej": de foreslåede emner som bogens kapitler, i den
// rækkefølge de flyttes til. "Tilpas emnerne selv" tager dem med.
export function BookContents({
  topics,
  order,
  onChange,
  onCustomize,
}: {
  topics: Topic[];
  order: string[];
  onChange: (order: string[]) => void;
  onCustomize: () => void;
}) {
  const { t } = useI18n();
  const items = order.flatMap((key) => topics.find((topic) => topic.key === key) ?? []);
  return (
    <View className="gap-3">
      <View className="rounded-box border border-base-300 bg-base-200 px-5 pb-1.5 pt-5">
        <Text variant="label" muted accessibilityRole="header">
          {t('flow.topics.contents')}
        </Text>
        <View className="mt-3">
          {items.map((topic, index) => (
            <OrderRow key={topic.key} topic={topic} index={index} keys={order} onChange={onChange}>
              <Text className="font-sans-bold text-[18px] leading-[24px]">{topic.title}</Text>
              <Text variant="bodySm" muted>
                {topic.question}
              </Text>
            </OrderRow>
          ))}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onCustomize}
        className="min-h-12 flex-row items-center justify-center gap-2 self-center rounded-field px-6 active:bg-base-200"
      >
        <Icon name="pencil" size={18} />
        <Text className="font-sans-medium">{t('flow.topics.customize')}</Text>
      </Pressable>
    </View>
  );
}

interface SummaryProps {
  topics: Topic[];
  selected: string[];
  min: number;
  max: number;
}

// "Din bog" under kataloget: det valgte i bogens rækkefølge, med en måler
// for hvor fuld bogen er. Et emne kan fjernes herfra, medmindre det har svar.
export function BookSummary({
  topics,
  selected,
  min,
  max,
  onChange,
}: SummaryProps & { onChange: (selected: string[]) => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const chosen = selected.flatMap((key) => topics.find((topic) => topic.key === key) ?? []);
  return (
    <View className="rounded-box bg-primary p-6">
      <View className="flex-row items-baseline justify-between gap-4">
        <Text variant="label" accessibilityRole="header" className="text-primary-content opacity-[0.72]">
          {t('flow.topics.book')}
        </Text>
        <Text className="font-sans-bold text-[24px] leading-[28px] text-primary-content">
          {selected.length}
          <Text className="font-sans-medium text-[16px] text-primary-content opacity-[0.72]">/{max}</Text>
        </Text>
      </View>
      <TopicMeter count={selected.length} min={min} max={max} />
      {chosen.length === 0 ? (
        <Text className="mt-5 text-primary-content opacity-[0.72]">{t('flow.topics.bookEmpty')}</Text>
      ) : (
        <View className="mt-5">
          {chosen.map((topic, index) => (
            <OrderRow key={topic.key} topic={topic} index={index} keys={selected} onChange={onChange} onPrimary>
              <View className="flex-row items-center gap-2">
                <Text className="flex-1 font-sans-medium text-[15px] leading-[21px] text-primary-content">{topic.title}</Text>
                {!topic.answered ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('flow.topics.remove', { topic: topic.title })}
                    onPress={() => onChange(selected.filter((key) => key !== topic.key))}
                    hitSlop={4}
                    className="h-11 w-11 items-center justify-center rounded-full active:bg-primary-content/10"
                  >
                    <Icon name="close" size={18} color={colors.primaryContent} />
                  </Pressable>
                ) : null}
              </View>
            </OrderRow>
          ))}
        </View>
      )}
    </View>
  );
}

// Ét felt pr. emne, der kan vælges. Felterne op til minimum står lidt
// stærkere. Web farver de valgte grønne ved minimum (confirm), men den farve
// findes ikke i mobilens tokens, så her siger teksten under det.
function TopicMeter({ count, min, max }: { count: number; min: number; max: number }) {
  const { t } = useI18n();
  const status =
    count < min
      ? t('topics.meter.needed', { count: min - count })
      : count < max
        ? `${t('topics.meter.ready')} ${t('topics.meter.room', { count: max - count })}`
        : t('topics.meter.full');
  return (
    <View className="mt-4">
      <View className="flex-row gap-1">
        {Array.from({ length: max }, (_, i) => (
          <View
            key={i}
            className={`h-1.5 flex-1 rounded-full ${
              i < count
                ? 'bg-primary-content'
                : i < min
                  ? 'bg-primary-content/30'
                  : 'bg-primary-content/10'
            }`}
          />
        ))}
      </View>
      <Text
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${t('topics.count', { count, min, max })}. ${status}`}
        className="mt-2 font-sans-medium text-[14px] leading-[20px] text-primary-content opacity-[0.72]"
      >
        {status}
      </Text>
    </View>
  );
}

// En række i bogens rækkefølge med kapitelnummeret og knapper til at flytte
// emnet op og ned. Træk og slip findes på web; her er det knapper, så det
// virker uden et gestus-bibliotek og med skærmlæser.
function OrderRow({
  topic,
  index,
  keys,
  onChange,
  onPrimary = false,
  children,
}: {
  topic: Topic;
  index: number;
  keys: string[];
  onChange: (keys: string[]) => void;
  onPrimary?: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const tint = onPrimary ? colors.primaryContent : undefined;
  function move(by: -1 | 1) {
    const next = [...keys];
    const [key] = next.splice(index, 1);
    next.splice(index + by, 0, key);
    onChange(next);
  }
  const buttons = [
    { by: -1 as const, icon: 'chevronUp' as const, label: 'mobile.topics.moveUp' as const, off: index === 0 },
    { by: 1 as const, icon: 'chevronDown' as const, label: 'mobile.topics.moveDown' as const, off: index === keys.length - 1 },
  ];
  return (
    <View className={`flex-row items-start gap-3 border-t py-3 ${onPrimary ? 'border-primary-content/15' : 'border-base-300'}`}>
      <Text className={`mt-0.5 w-7 font-sans-bold text-[16px] opacity-[0.72] ${onPrimary ? 'text-primary-content' : ''}`}>
        {chapterNumber(index)}
      </Text>
      <View className="flex-1">{children}</View>
      <View className="flex-row">
        {buttons.map(({ by, icon, label, off }) => (
          <Pressable
            key={icon}
            accessibilityRole="button"
            accessibilityLabel={t(label, { topic: topic.title })}
            accessibilityState={{ disabled: off }}
            disabled={off}
            onPress={() => move(by)}
            className={`h-11 w-9 items-center justify-center rounded-full ${off ? 'opacity-30' : ''}`}
          >
            <Icon name={icon} size={20} color={tint} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// Det valgte på én linje over knappen, så man kan se det, mens man scroller.
export function BookSummaryBar({ topics, selected, min, max }: SummaryProps) {
  const { t } = useI18n();
  const titles = selected.flatMap((key) => topics.find((topic) => topic.key === key)?.title ?? []);
  return (
    <View className="gap-0.5">
      <Text accessibilityLiveRegion="polite" className="font-sans-bold text-[15px] leading-[21px]">
        {t('flow.topics.book')}
        <Text className="font-sans text-[15px] opacity-[0.72]">{`  ${t('topics.count', { count: selected.length, min, max })}`}</Text>
      </Text>
      {titles.length > 0 ? (
        <Text variant="bodySm" muted numberOfLines={1}>
          {titles.join(', ')}
        </Text>
      ) : null}
    </View>
  );
}
