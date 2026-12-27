import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';

/**
 * Menuen for ét afsnit (webbens AnswerMenu og DeleteAnswerDialog): Rediger,
 * Kopiér og Slet. Bekræftelsen af Slet står i samme ark, fordi iOS ikke kan
 * åbne et nyt ark, mens det gamle lukker. Kun Kopiér, når svarene er låst.
 */
export function AnswerMenu({
  source,
  text,
  editable,
  deleting,
  deleteFailed,
  onEdit,
  onCopy,
  onDelete,
  onClose,
}: {
  // Linjen om afsnittet ("Indtalt", "4 min", "12. nov."), så man ved, hvilket det er.
  source: string[];
  text: string;
  editable: boolean;
  deleting: boolean;
  deleteFailed: boolean;
  onEdit: () => void;
  onCopy: () => void;
  // Svarer om afsnittet blev slettet.
  onDelete: () => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [confirming, setConfirming] = useState(false);
  // Det valgte sker, når arket er lukket, så tastaturet ikke åbner bag det.
  const chosen = useRef<(() => void) | null>(null);

  return (
    <Sheet
      onClose={() => {
        onClose();
        chosen.current?.();
      }}
      header={
        confirming ? (
          <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
            {t('answers.deleteTitle')}
          </Text>
        ) : (
          <View accessible className="min-h-10 flex-row flex-wrap items-center gap-x-4">
            {source.map((part) => (
              <Text key={part} variant="bodySm" muted>
                {part}
              </Text>
            ))}
          </View>
        )
      }
    >
      {(close) => {
        const item = (icon: IconName, label: string, onPress: () => void, danger = false) => (
          <Pressable
            accessibilityRole="button"
            onPress={onPress}
            className="min-h-14 flex-row items-center gap-3.5 rounded-input px-2 active:bg-base-200"
          >
            <Icon name={icon} size={22} color={danger ? colors.error : undefined} />
            <Text className={danger ? 'font-sans-bold text-error' : 'font-sans-medium'}>{label}</Text>
          </Pressable>
        );
        const choose = (action: () => void) => {
          chosen.current = action;
          close();
        };
        if (confirming) {
          return (
            <ScrollView className="shrink" contentContainerClassName="gap-4 px-6 pb-6 pt-4">
              <View className="border-l-[3px] border-base-300 pl-3">
                <Text numberOfLines={3}>{text}</Text>
              </View>
              <Text muted>{t('answers.deleteText')}</Text>
              {deleteFailed ? <ErrorToast message={t('answers.deleteError')} /> : null}
              <View className="gap-2">
                <Button
                  variant="error"
                  label={t('answers.deleteConfirm')}
                  loading={deleting}
                  onPress={() =>
                    void onDelete().then((done) => {
                      if (done) close();
                    })
                  }
                />
                <Button variant="ghost" label={t('answers.cancel')} disabled={deleting} onPress={close} />
              </View>
            </ScrollView>
          );
        }
        return (
          <View className="px-4 pb-6 pt-2">
            {editable ? item('pencil', t('answers.edit'), () => choose(onEdit)) : null}
            {item('copy', t('answers.copyShort'), () => choose(onCopy))}
            {editable ? (
              <View className="mt-1.5 border-t border-base-300 pt-1.5">
                {item('trash', t('answers.deleteShort'), () => setConfirming(true), true)}
              </View>
            ) : null}
            <Button variant="soft" label={t('answers.menuClose')} onPress={close} className="mt-4" />
          </View>
        );
      }}
    </Sheet>
  );
}

/**
 * Når man går tilbage fra emnet med rettelser, der ikke er gemt. Gem er det
 * første valg. Krydset, et tryk udenfor og et træk ned bliver på skærmen.
 */
export function UnsavedSheet({
  pending,
  failed,
  onSave,
  onDiscard,
  onClose,
}: {
  pending: boolean;
  failed: boolean;
  // Svarer om alt blev gemt.
  onSave: () => Promise<boolean>;
  onDiscard: () => void;
  // leave: gå videre, nu hvor arket er lukket.
  onClose: (leave: boolean) => void;
}) {
  const { t } = useI18n();
  const leave = useRef(false);
  return (
    <Sheet
      onClose={() => onClose(leave.current)}
      header={
        <Text variant="h3" accessibilityRole="header" className="font-sans-bold">
          {t('answers.unsavedTitle')}
        </Text>
      }
    >
      {(close) => {
        const go = () => {
          leave.current = true;
          close();
        };
        return (
          <ScrollView className="shrink" contentContainerClassName="gap-4 px-6 pb-6 pt-4">
            <Text muted>{t('answers.unsavedText')}</Text>
            {failed ? <ErrorToast message={t('answers.saveError')} /> : null}
            <View className="gap-2">
              <Button
                label={t('answers.save')}
                loading={pending}
                onPress={() =>
                  void onSave().then((saved) => {
                    if (saved) go();
                  })
                }
              />
              <Button
                variant="ghost"
                label={t('answers.unsavedDiscard')}
                disabled={pending}
                onPress={() => {
                  onDiscard();
                  go();
                }}
              />
            </View>
          </ScrollView>
        );
      }}
    </Sheet>
  );
}
