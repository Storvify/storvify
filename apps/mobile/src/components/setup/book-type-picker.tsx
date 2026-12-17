import { BookTemplateIdSchema, StoryMethodSchema, storyMethod, type BookTemplateId } from '@storvify/shared';
import { View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { Icon, type IconName } from '../icons';
import { Text } from '../ui/text';
import { ChoiceCard } from './choice-card';

const icons: Record<BookTemplateId, IconName> = {
  'one-chapter': 'heart',
  'life-story': 'book',
  legacy: 'users',
  free: 'mic',
};

const POINTS = [1, 2, 3] as const;

// Bogtyperne i én liste uden overskrifter, de guidede først (som apps/app på
// mobil). Den valgte types tre punkter folder sig ud under valget, så
// forskellen ses, før man går videre.
const ORDER = StoryMethodSchema.options.flatMap((method) =>
  BookTemplateIdSchema.options.filter((id) => storyMethod(id) === method),
);

export function BookTypePicker({ value, onChange }: { value: BookTemplateId; onChange: (value: BookTemplateId) => void }) {
  const { t } = useI18n();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('flow.type.title')} className="gap-2.5">
      {ORDER.map((id) => (
        <ChoiceCard
          key={id}
          icon={icons[id]}
          title={t(`bookType.${id}.title`)}
          text={t(`bookType.${id}.text`)}
          checked={id === value}
          onPress={() => onChange(id)}
        >
          <View className="gap-2.5 pl-[58px]">
            {id === 'one-chapter' ? (
              <View className="self-start rounded-selector bg-secondary/20 px-2.5 py-0.5">
                <Text className="font-sans-medium text-[13px] leading-[18px]">{t('bookType.one-chapter.tag')}</Text>
              </View>
            ) : null}
            {POINTS.map((n) => (
              <View key={n} className="flex-row gap-2.5">
                <View className="mt-1">
                  <Icon name="check" size={16} />
                </View>
                <Text variant="bodySm" className="flex-1">
                  {t(`bookType.${id}.point${n}`)}
                </Text>
              </View>
            ))}
          </View>
        </ChoiceCard>
      ))}
    </View>
  );
}
