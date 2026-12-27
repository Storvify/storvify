import { useSaveTextAnswer } from '@storvify/api-client';
import { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { deleteTextDraft, loadTextDraft, saveTextDraft, type TextDraftKey } from '../interview/text-drafts';

/**
 * Bunden, når man skriver et minde i stedet for at tale. Teksten ligger som
 * kladde på enheden, så den står der igen, når man kommer tilbage.
 */
export function WriteMemory({
  id,
  draftKey,
  question,
  onSpeak,
  onSaved,
}: {
  id: string;
  draftKey: TextDraftKey;
  // Det valgte spørgsmål fra "Luk hullerne", hvis der er et.
  question?: string;
  // Tilbage til mikrofonen. Kladden bliver liggende.
  onSpeak: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { colors, textScale } = useTheme();
  const save = useSaveTextAnswer(id);
  const [text, setText] = useState('');
  const touched = useRef(false);

  // Kladden hentes ind, medmindre man allerede er begyndt at skrive.
  useEffect(() => {
    let active = true;
    void loadTextDraft(draftKey).then((saved) => {
      if (active && saved && !touched.current) setText(saved);
    });
    return () => {
      active = false;
    };
    // Kun når feltet åbner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function change(next: string) {
    touched.current = true;
    setText(next);
    saveTextDraft(draftKey, next);
  }
  function submit() {
    save.mutateAsync({ text }).then(
      () => {
        deleteTextDraft(draftKey);
        onSaved();
      },
      () => undefined, // Fejlen vises fra save.isError.
    );
  }

  return (
    <View className="w-full gap-4 rounded-box border border-base-300 bg-base-100 px-4 py-5">
      <Text className="font-sans-bold">{question ?? t('memories.textLabel')}</Text>
      {save.isError ? <ErrorToast message={t('memories.saveError')} /> : null}
      <TextInput
        autoFocus
        multiline
        editable={!save.isPending}
        value={text}
        onChangeText={change}
        placeholder={t('memories.textPlaceholder')}
        placeholderTextColor={`${colors.baseContent}99`}
        accessibilityLabel={t('memories.textLabel')}
        textAlignVertical="top"
        style={{ fontSize: 18 * textScale, lineHeight: 27 * textScale }}
        className={`max-h-48 min-h-28 rounded-input bg-base-200/60 px-4 py-3 font-sans text-base-content ${save.isPending ? 'opacity-60' : ''}`}
      />
      <View className="gap-2">
        <Button label={t('memories.save')} loading={save.isPending} disabled={!text.trim()} onPress={submit} />
        <Button variant="ghost" icon="mic" label={t('interview.speakInstead')} disabled={save.isPending} onPress={onSpeak} />
      </View>
    </View>
  );
}
