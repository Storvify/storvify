import { useUpdateFact } from '@storvify/api-client';
import { CHECKED_FACT_KINDS, type CheckedFactKind, type Fact } from '@storvify/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Field } from '../../components/ui/field';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';

// Så mange vises i en gruppe, før man trykker "Vis alle".
const PREVIEW = 5;

/**
 * Alt det, der ser rigtigt ud, grupperet som navne, steder og tidspunkter,
 * med søgning, så man hurtigt kan finde et navn og rette det.
 */
export function Understood({ id, facts }: { id: string; facts: Fact[] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const groups = CHECKED_FACT_KINDS.map((kind) => ({
    kind,
    facts: facts.filter(
      (fact) =>
        fact.kind === kind && (!needle || `${fact.value} ${fact.detail ?? ''}`.toLowerCase().includes(needle)),
    ),
  })).filter((group) => group.facts.length > 0);

  return (
    <View className="rounded-box border border-base-300 p-5">
      <Text variant="lead" accessibilityRole="header" className="font-sans-bold">
        {t('facts.understood')}
      </Text>
      <Text muted className="mb-4 mt-1">
        {t('facts.understoodLead', { count: String(facts.length) })}
      </Text>
      <Field
        label={t('facts.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('facts.searchPlaceholder')}
      />
      {groups.length === 0 ? (
        <Text muted className="mt-4">
          {t(facts.length === 0 ? 'facts.empty' : 'facts.noMatch')}
        </Text>
      ) : null}
      {groups.map((group, i) => (
        <FactGroup
          key={group.kind}
          id={id}
          kind={group.kind}
          facts={group.facts}
          first={i === 0}
          searching={needle.length > 0}
        />
      ))}
    </View>
  );
}

// Den første gruppe er åben fra start, og under en søgning er alle åbne.
function FactGroup({
  id,
  kind,
  facts,
  first,
  searching,
}: {
  id: string;
  kind: CheckedFactKind;
  facts: Fact[];
  first: boolean;
  searching: boolean;
}) {
  const { t } = useI18n();
  const [toggled, setToggled] = useState<boolean | null>(null);
  const [all, setAll] = useState(false);
  const open = searching || (toggled ?? first);
  const visible = all ? facts : facts.slice(0, PREVIEW);
  return (
    <View className="mt-4 border-t border-base-300">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled: searching }}
        disabled={searching}
        onPress={() => setToggled(!open)}
        className="min-h-14 flex-row items-center gap-3 active:opacity-70"
      >
        <Text className="flex-1 font-sans-bold">{t(`facts.kind.${kind}`)}</Text>
        <Text variant="bodySm" muted>
          {facts.length}
        </Text>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={20} />
      </Pressable>
      {open ? visible.map((fact) => <FactItem key={fact.id} id={id} fact={fact} />) : null}
      {open && !all && facts.length > PREVIEW ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAll(true)}
          className="min-h-12 justify-center self-start active:opacity-70"
        >
          <Text className="font-sans-medium underline">{t('facts.showAll', { count: String(facts.length) })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function FactItem({ id, fact }: { id: string; fact: Fact }) {
  const { t } = useI18n();
  const update = useUpdateFact(id);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(fact.value);
  const [detail, setDetail] = useState(fact.detail ?? '');

  function edit() {
    setValue(fact.value);
    setDetail(fact.detail ?? '');
    update.reset();
    setEditing(true);
  }

  if (editing) {
    return (
      <View className="gap-4 py-3">
        <Field label={t('facts.value')} value={value} onChangeText={setValue} />
        <Field label={t('facts.detail')} value={detail} onChangeText={setDetail} />
        {update.isError ? <ErrorToast message={t('facts.saveError')} /> : null}
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('facts.save')}
            loading={update.isPending}
            disabled={!value.trim()}
            onPress={() =>
              update.mutate(
                { factId: fact.id, input: { value: value.trim(), detail: detail.trim() || null } },
                { onSuccess: () => setEditing(false) },
              )
            }
          />
          <Button
            variant="ghost"
            label={t('facts.cancel')}
            disabled={update.isPending}
            onPress={() => setEditing(false)}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="min-h-14 flex-row items-center gap-2.5">
      <Icon name="check" size={16} />
      <View accessible className="min-w-0 flex-1 py-1.5">
        <Text className="font-sans-bold">{fact.value}</Text>
        {fact.detail ? (
          <Text variant="bodySm" muted>
            {fact.detail}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('facts.editLabel', { value: fact.value })}
        onPress={edit}
        className="h-12 w-12 items-center justify-center rounded-full active:bg-base-200"
      >
        <Icon name="pencil" size={18} />
      </Pressable>
    </View>
  );
}
