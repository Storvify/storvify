import type { HandoverChoices, HandoverOption } from '@storvify/shared';
import { Pressable, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { Text } from '../ui/text';

/**
 * En færdig bog, familien kan læse: giv den videre, eller slet den også. Begge
 * svar ser ens ud, og kun et valg fra "Del bog" er sat på forhånd
 * (docs/DOMAIN.md, "Giv bogen videre"). Samme som handover-choice.tsx på web.
 */
export function HandoverChoice({
  option: { bookId, title, people },
  choices,
  onChoose,
}: {
  option: HandoverOption;
  choices: HandoverChoices;
  onChoose: (toUserId: string | null) => void;
}) {
  const { t } = useI18n();
  const chosen = choices[bookId];
  const names = people.map((person) => ({ id: person.userId, name: person.name ?? person.email ?? '' }));
  const heir = names.find(({ id }) => id === chosen);
  const rows = [
    ...names.map(({ id, name }) => ({ id: id as string | null, label: t('handover.give', { name }) })),
    { id: null, label: t('handover.delete') },
  ];
  return (
    <View className="gap-2">
      <Text className="pb-1 font-sans-bold">{t('handover.title', { title })}</Text>
      <View accessibilityRole="radiogroup" className="gap-2">
        {rows.map(({ id, label }) => {
          const checked = chosen === id;
          return (
            <Pressable
              key={id ?? 'delete'}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => onChoose(id)}
              className={`min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3 active:opacity-80 ${checked ? 'bg-primary/10' : 'bg-base-200'}`}
            >
              <View className="size-6 items-center justify-center rounded-full border-2 border-primary bg-base-100">
                {checked ? <View className="size-3 rounded-full bg-primary" /> : null}
              </View>
              <Text className="flex-1 font-sans-medium">{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {heir ? (
        <Text variant="bodySm" muted>
          {t('handover.info', { name: heir.name })}
        </Text>
      ) : null}
    </View>
  );
}
