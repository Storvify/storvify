import type { BookMemories, GapQuestion } from '@storvify/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';

// Idéer at fortælle ud fra, én ad gangen. Efter hvert minde står den næste.
const IDEAS = [
  'memories.idea.1',
  'memories.idea.2',
  'memories.idea.3',
  'memories.idea.4',
  'memories.idea.5',
  'memories.idea.6',
  'memories.idea.7',
  'memories.idea.8',
  'memories.idea.9',
  'memories.idea.10',
  'memories.idea.11',
  'memories.idea.12',
] as const;

export function Idea({ told }: { told: number }) {
  const { t } = useI18n();
  const [skipped, setSkipped] = useState(0);
  return (
    <View className="gap-2 rounded-box bg-base-200 p-5">
      <Text variant="bodySm" muted className="font-sans-medium">
        {t('memories.ideasTitle')}
      </Text>
      <Text accessibilityLiveRegion="polite" className="text-[20px] leading-[27px]">
        {t(IDEAS[(told + skipped) % IDEAS.length]!)}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setSkipped(skipped + 1)}
        className="-mb-2 -ml-3 min-h-12 flex-row items-center gap-2 self-start rounded-field px-3 active:bg-base-300"
      >
        <Icon name="shuffle" size={18} />
        <Text className="font-sans-medium text-[17px] leading-[23px]">{t('memories.ideaNext')}</Text>
      </Pressable>
    </View>
  );
}

/** "Vil du fortælle lidt mere?": spørgsmål til det, der kun er nævnt i forbifarten. */
export function Gaps({
  questions,
  asked,
  busy,
  onAsk,
  onSkip,
}: {
  questions: GapQuestion[];
  asked: GapQuestion | null;
  busy: boolean;
  onAsk: (question: GapQuestion | null) => void;
  onSkip: (question: GapQuestion) => void;
}) {
  const { t } = useI18n();
  return (
    <View className="gap-4 rounded-box bg-base-200 p-5">
      <View className="gap-1">
        <Text accessibilityRole="header" className="font-sans-bold text-[20px] leading-[26px]">
          {t('memories.gapsTitle')}
        </Text>
        <Text variant="bodySm" muted>
          {t('memories.gapsLead')}
        </Text>
      </View>
      {questions.map((question) => {
        const chosen = asked?.id === question.id;
        return (
          <View key={question.id} className={`gap-3 rounded-box border bg-base-100 p-4 ${chosen ? 'border-primary' : 'border-base-300'}`}>
            <Text>{question.text}</Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                variant={chosen ? 'soft' : 'primary'}
                icon={chosen ? 'check' : 'mic'}
                label={t(chosen ? 'memories.gapsChosen' : 'memories.gapsTell')}
                onPress={() => onAsk(chosen ? null : question)}
              />
              <Button variant="ghost" label={t('memories.gapsSkip')} disabled={busy} onPress={() => onSkip(question)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Minderne, det nyeste øverst. */
export function MemoryList({ memories }: { memories: BookMemories['memories'] }) {
  const { t, locale } = useI18n();
  return (
    <View className="rounded-box border border-base-300 px-4">
      {memories.map((memory, i) => (
        <View
          key={memory.id}
          accessible
          className={`min-h-14 flex-row items-center gap-3 py-3 ${i > 0 ? 'border-t border-base-300' : ''}`}
        >
          <Icon name={memory.kind === 'voice' ? 'mic' : 'type'} size={20} />
          <View className="min-w-0 flex-1">
            <Text>{t('memories.item', { number: memories.length - i })}</Text>
            {memory.unclear ? (
              <Text variant="bodySm" className="font-sans-medium text-error">
                {t('answers.unclearShort')}
              </Text>
            ) : null}
          </View>
          <Text variant="bodySm" muted>
            {new Date(memory.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
          </Text>
        </View>
      ))}
    </View>
  );
}
