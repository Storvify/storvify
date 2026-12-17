import { useRemoveFact, useUpdateFact } from '@storvify/api-client';
import type { CheckedFactKind, Fact } from '@storvify/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

/**
 * Ét faktum, vi er i tvivl om. Siger svarene forskellige ting, vælger
 * brugeren mellem dem (Jevs bud er valgt på forhånd, når Jev er sikker).
 * Fandt vi det ikke i svarene, siger brugeren, om det passer, retter det eller
 * fjerner det.
 */
export function DoubtCard({ id, fact, titles }: { id: string; fact: Fact; titles: Map<string, string> }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const update = useUpdateFact(id);
  const remove = useRemoveFact(id);
  const kind = fact.kind as CheckedFactKind;
  const conflict = fact.alternatives.length > 0;
  const options = [fact.value, ...fact.alternatives.map((alt) => alt.value)];
  const [choice, setChoice] = useState<string | null>(
    conflict && fact.suggested !== null ? `o${fact.suggested}` : null,
  );
  const [value, setValue] = useState(conflict ? '' : fact.value);
  const [detail, setDetail] = useState(fact.detail ?? '');
  const quotes = [{ quote: fact.quote, topicKey: fact.topicKey }, ...fact.alternatives];
  const pending = update.isPending || remove.isPending;
  const typing = choice === 'other' || choice === 'edit';

  function save(input: { value: string; detail: string | null }) {
    update.mutate({ factId: fact.id, input });
  }
  function next() {
    if (choice === 'remove') return remove.mutate(fact.id);
    if (choice === 'yes') return save({ value: fact.value, detail: fact.detail });
    if (typing) return save({ value: value.trim(), detail: detail.trim() || null });
    if (choice) save({ value: options[Number(choice.slice(1))]!, detail: fact.detail });
  }

  // De egentlige svar er store knapper. Undtagelsen ("Et andet tidspunkt",
  // "Det har jeg ikke sagt") står roligere under dem.
  const choices = conflict
    ? options.map((option, i) => ({ key: `o${i}`, label: option }))
    : [
        { key: 'yes', label: t('facts.doubt.yes') },
        { key: 'edit', label: t('facts.doubt.edit') },
      ];
  const aside: { key: string; label: string; icon: IconName } = conflict
    ? { key: 'other', label: t(`facts.doubt.other.${kind}`), icon: 'pencil' }
    : { key: 'remove', label: t('facts.doubt.remove'), icon: 'trash' };
  const radio = (key: string) =>
    ({
      accessibilityRole: 'radio',
      accessibilityState: { checked: choice === key, disabled: pending },
      disabled: pending,
      onPress: () => setChoice(key),
    }) as const;

  return (
    <View className="rounded-box border border-base-300 bg-base-200 p-5">
      <View className="flex-row items-center gap-1.5 self-start rounded-full bg-secondary/20 px-3 py-1">
        <Icon name={conflict ? 'alert' : 'help'} size={16} />
        <Text variant="bodySm" className="shrink font-sans-bold">
          {t(conflict ? `facts.doubt.conflict.${kind}` : 'facts.doubt.notFound')}
        </Text>
      </View>
      <Text variant="h3" accessibilityRole="header" className="mt-3.5 font-sans-bold">
        {conflict ? (fact.question ?? fact.value) : fact.value}
      </Text>
      {!conflict && fact.detail ? <Text muted>{fact.detail}</Text> : null}
      {/* Web viser forklaringen i et tip; på en telefon står den fremme. */}
      <Text muted className="mt-1.5">
        {t(conflict ? 'facts.doubt.conflictLead' : 'facts.doubt.notFoundLead')}
      </Text>

      <View className="mt-5 gap-3">
        {quotes.map((q, i) => (
          <View key={i} accessible className="gap-2 rounded-box border border-base-300 bg-base-100 px-4 py-3.5">
            <Text>“{q.quote}”</Text>
            <Text variant="bodySm" muted>
              {q.topicKey && titles.has(q.topicKey)
                ? t('facts.from', { topic: titles.get(q.topicKey)! })
                : t('facts.fromMemories')}
            </Text>
          </View>
        ))}
      </View>

      <View accessibilityRole="radiogroup" className="mt-6 gap-2.5">
        <Text className="font-sans-medium">{t(conflict ? 'facts.doubt.pick' : 'facts.doubt.right')}</Text>
        {choices.map((option) => {
          const checked = choice === option.key;
          return (
            <Pressable
              key={option.key}
              {...radio(option.key)}
              className={`min-h-14 flex-row items-center justify-center gap-2 rounded-field px-5 py-2 ${checked ? 'bg-primary' : 'bg-base-100 active:bg-base-300'}`}
            >
              <Text className={`shrink text-center font-sans-medium ${checked ? 'text-primary-content' : ''}`}>
                {option.label}
              </Text>
              {checked ? <Icon name="check" size={18} color={colors.primaryContent} /> : null}
            </Pressable>
          );
        })}
        {conflict && fact.suggested !== null ? (
          <Text variant="bodySm" muted>
            {t('facts.doubt.suggested')}
          </Text>
        ) : null}
        <Pressable
          {...radio(aside.key)}
          className={`min-h-12 flex-row items-center gap-2 self-start rounded-full px-4 ${choice === aside.key ? 'bg-base-100' : 'active:bg-base-100'}`}
        >
          <Icon name={aside.icon} size={18} />
          <Text className="shrink font-sans-medium">{aside.label}</Text>
          {choice === aside.key ? <Icon name="check" size={18} /> : null}
        </Pressable>
      </View>

      {typing ? (
        <View className="mt-3 gap-4">
          <Field label={t(`facts.doubt.write.${kind}`)} value={value} onChangeText={setValue} />
          {!conflict ? <Field label={t('facts.detail')} value={detail} onChangeText={setDetail} /> : null}
        </View>
      ) : null}

      {update.isError || remove.isError ? (
        <View className="mt-4">
          <Alert message={t('facts.saveError')} />
        </View>
      ) : null}

      <View className="mt-6 gap-2">
        <Button
          label={t('facts.doubt.next')}
          loading={pending}
          disabled={!choice || (typing && !value.trim())}
          onPress={next}
        />
        {/* Ved brugeren det ikke, står begge svar i bogen, så den skriver det
            åbent i stedet for at gætte. */}
        {conflict ? (
          <Button
            variant="ghost"
            label={t('facts.doubt.unknown')}
            disabled={pending}
            onPress={() => save({ value: options.join(` ${t('facts.or')} `), detail: fact.detail })}
          />
        ) : null}
      </View>
    </View>
  );
}
