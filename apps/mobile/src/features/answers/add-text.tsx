import { useSaveTextAnswer } from '@storvify/api-client';
import { askInput, type Ask } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../components/ui/button';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { deleteTextDraft, loadTextDraft, saveTextDraft, type TextDraftKey } from '../interview/text-drafts';
import { TextArea } from './text-area';
import { ThreadRow } from './thread-row';

/**
 * Feltet under et spørgsmåls afsnit, når man har valgt Skriv. Afsnittet gemmes
 * som et nyt svar til spørgsmålet, og så lukker feltet. Teksten ligger som
 * kladde under spørgsmålet, den samme som i interviewets skrivefelt.
 */
export function AddText({
  id,
  draftKey,
  ask,
  onDone,
}: {
  id: string;
  draftKey: TextDraftKey;
  // Spørgsmålet, afsnittet svarer på.
  ask: Ask | null;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const saveText = useSaveTextAnswer(id);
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
  function save() {
    saveText.mutateAsync({ topicKey: draftKey.topicKey, text, ...askInput(ask) }).then(
      () => {
        deleteTextDraft(draftKey);
        onDone();
      },
      () => undefined, // Fejlen vises fra saveText.isError.
    );
  }

  return (
    <ThreadRow kind="text">
      <View className="gap-3 pb-4">
        <TextArea
          label={t('interview.answerLabel')}
          placeholder={t('interview.answerPlaceholder')}
          value={text}
          onChangeText={change}
          disabled={saveText.isPending}
        />
        {saveText.isError ? <ErrorToast message={t('interview.saveError')} /> : null}
        <View className="flex-row flex-wrap justify-end gap-2">
          {/* Lukker feltet, men teksten bliver liggende som kladde. */}
          <Button variant="ghost" label={t('answers.cancel')} disabled={saveText.isPending} onPress={onDone} />
          <Button
            icon="plus"
            label={t('interview.toldAdd')}
            loading={saveText.isPending}
            disabled={!text.trim()}
            onPress={save}
          />
        </View>
      </View>
    </ThreadRow>
  );
}
