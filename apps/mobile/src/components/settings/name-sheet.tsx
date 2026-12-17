import { useUpdateName } from '@storvify/api-client';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Field } from '../ui/field';
import { Text } from '../ui/text';

// Ret navnet fra indstillinger, som ChangeNameDialog i apps/app. Et ark nedefra;
// et tryk udenfor lukker det. Navnet vises overalt i appen med det samme.
export function NameSheet({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(name);
  const update = useUpdateName(userId);

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end">
        <Pressable accessibilityLabel={t('changePassword.cancel')} onPress={onClose} className="absolute inset-0 bg-overlay" />
        <View style={{ paddingBottom: insets.bottom + 24 }} className="gap-4 rounded-t-box bg-base-100 px-6 pt-6">
          <Text variant="h3" accessibilityRole="header">
            {t('changeName.title')}
          </Text>
          <Field label={t('settings.name')} value={value} onChangeText={setValue} />
          {update.isError ? <Alert message={t('settings.saveError')} /> : null}
          <View className="gap-2">
            <Button
              label={t(update.isPending ? 'changePassword.saving' : 'changePassword.save')}
              loading={update.isPending}
              disabled={!value.trim()}
              onPress={() => update.mutate({ name: value.trim() }, { onSuccess: onClose })}
            />
            <Button variant="ghost" label={t('changePassword.cancel')} onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
