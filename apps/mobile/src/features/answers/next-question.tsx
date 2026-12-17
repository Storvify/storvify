import { askLabel, TOPIC_QUESTIONS, type Ask } from '@storvify/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { TopicBar } from '../interview/topic-progress';

/**
 * Emnets fremskridt og det næste spørgsmål i én boks øverst, foldet sammen,
 * så teksten stadig er det første, man læser. Begge måder at svare på fører
 * til interviewet på netop det spørgsmål.
 */
export function NextQuestion({
  question,
  answered,
  canSwap,
  onSwap,
  onAnswer,
}: {
  question: Ask;
  // Hvor mange af emnets tre spørgsmål der er besvaret.
  answered: number;
  canSwap: boolean;
  onSwap: () => void;
  onAnswer: (write: boolean) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View className="rounded-box border border-accent/40 bg-accent/10 px-4">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        className="min-h-14 justify-center py-3 active:opacity-70"
      >
        <View className="flex-row items-center gap-2.5">
          <TopicBar answered={answered} />
          <Text variant="bodySm" className="min-w-0 flex-1 font-sans-medium">
            {t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
          </Text>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={20} />
        </View>
        {!open ? (
          <Text variant="bodySm" numberOfLines={1} className="mt-1">
            {t('topicNext.label')} {question.text}
          </Text>
        ) : null}
      </Pressable>
      {open ? (
        <View className="border-t border-accent/30 pb-4 pt-3">
          <View className="min-h-11 flex-row items-center justify-between gap-3">
            {/* Har emnet allerede sine tre svar, er spørgsmålet et tilbud. */}
            <Text variant="label" muted accessibilityRole="header" className="min-w-0 flex-1">
              {t(answered >= TOPIC_QUESTIONS ? 'topicNext.extra' : 'topicNext.title')}
            </Text>
            {canSwap ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('interview.swap')}
                onPress={onSwap}
                className="h-11 w-11 items-center justify-center rounded-full active:bg-accent/20"
              >
                <Icon name="shuffle" size={18} />
              </Pressable>
            ) : null}
          </View>
          <View accessibilityLiveRegion="polite" className="mt-1 items-start gap-2">
            <View className="rounded-full bg-base-100 px-2.5 py-0.5">
              <Text variant="bodySm" className="font-sans-bold">
                {askLabel(question, t)}
              </Text>
            </View>
            <Text variant="lead" className="font-sans-bold">
              {question.text}
            </Text>
          </View>
          <View className="mt-4 flex-row flex-wrap gap-2">
            <Pressable
              accessibilityRole="button"
              onPress={() => onAnswer(false)}
              className="min-h-12 flex-row items-center gap-2 rounded-field bg-accent px-6 active:opacity-80"
            >
              <Icon name="mic" size={20} color={colors.accentContent} />
              <Text className="font-sans-medium text-accent-content">{t('topicNext.answer')}</Text>
            </Pressable>
            <Button variant="soft" icon="pencil" label={t('answers.write')} onPress={() => onAnswer(true)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
