import { useResolveBlocked } from '@storvify/api-client';
import type { BlockedAudio, BookAudio } from '@storvify/shared';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Button } from '../ui/button';
import { Text } from '../ui/text';
import { ErrorToast } from '../ui/toast';

/**
 * Et kapitel med et afsnit, der ikke kunne læses op (docs/BOOK_PIPELINE.md,
 * "Oplæsning"). Felterne har forslaget, ellers den nuværende tekst. Som
 * BlockedAudioCard i apps/app.
 */
export function BlockedAudioCard({
  bookId,
  chapter,
  blocked,
}: {
  bookId: string;
  chapter: BookAudio['chapters'][number];
  blocked: BlockedAudio;
}) {
  const { t } = useI18n();
  const { textScale } = useTheme();
  const resolve = useResolveBlocked(bookId);
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(blocked.paragraphs.map((p) => [p.id, p.suggestion ?? p.text])),
  );
  const count = blocked.paragraphs.length;
  const suggested = blocked.paragraphs.every((p) => p.suggestion !== null);
  // Den samme tekst ville blive afvist igen.
  const changed = blocked.paragraphs.every((p) => {
    const text = texts[p.id]!.trim();
    return text !== '' && text !== p.text;
  });

  return (
    <View className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <Text variant="body" className="font-sans-bold">
        {t(count === 1 ? 'voicing.blocked.title.one' : 'voicing.blocked.title.other', {
          count,
          chapter: chapter.title,
        })}
      </Text>
      <Text variant="bodySm" muted accessibilityLiveRegion="polite" className="mt-0.5">
        {t(blocked.state === 'ask' && !suggested ? 'voicing.blocked.write' : `voicing.blocked.${blocked.state}`)}
      </Text>
      {blocked.state === 'preparing' ? null : (
        <View className="mt-3 gap-3">
          {blocked.paragraphs.map((p) => (
            <TextInput
              key={p.id}
              multiline
              scrollEnabled={false}
              editable={!resolve.isPending}
              value={texts[p.id]}
              onChangeText={(text) => setTexts({ ...texts, [p.id]: text })}
              accessibilityLabel={t('voicing.blocked.field')}
              textAlignVertical="top"
              style={{ fontSize: 18 * textScale, lineHeight: 29 * textScale }}
              className="min-h-28 rounded-input border border-field bg-base-100 px-3 py-3 font-sans text-base-content"
            />
          ))}
          {resolve.isError ? <ErrorToast message={t('voicing.blocked.error')} /> : null}
          <Button
            label={t('voicing.blocked.approve')}
            disabled={!changed || resolve.isPending}
            onPress={() =>
              resolve.mutate({
                chapterId: chapter.chapterId,
                input: {
                  action: 'approve',
                  paragraphs: blocked.paragraphs.map((p) => ({ id: p.id, text: texts[p.id]! })),
                },
              })
            }
          />
          <Button
            variant="soft"
            label={t('voicing.blocked.skip')}
            disabled={resolve.isPending}
            onPress={() => resolve.mutate({ chapterId: chapter.chapterId, input: { action: 'skip' } })}
          />
          <Text variant="bodySm" muted>
            {t('voicing.blocked.skipNote')}
          </Text>
        </View>
      )}
    </View>
  );
}
