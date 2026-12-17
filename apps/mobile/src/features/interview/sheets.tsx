import {
  answeredQuestions,
  FOLLOW_UP_REPORT_NOTE_MAX,
  FollowUpReportReasonSchema,
  mainCount,
  TOPIC_QUESTIONS,
  type BookAnswers,
  type BookStory,
  type FollowUpReportReason,
  type TopicShape,
} from '@storvify/shared';
import { useState } from 'react';
import { Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { useTheme } from '../../lib/theme';
import { Sheet } from '../../components/ui/sheet';
import { TopicBar, TopicMark } from './topic-progress';

/**
 * Bogens emner ("Skift emne"): mærket og stregerne viser, hvor langt man er
 * med hvert emne, og det, man er på, er markeret. Et tryk går til emnet.
 */
export function TopicSheet({
  topics,
  answerTopics,
  current,
  onChoose,
  onClose,
}: {
  topics: BookStory['topics'];
  answerTopics: BookAnswers['topics'];
  current: number;
  onChoose: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Sheet
      onClose={onClose}
      header={
        <>
          <Text variant="h3" accessibilityRole="header">
            {t('interview.changeTopic')}
          </Text>
          <Text variant="bodySm" muted className="mt-1">
            {t('interview.changeTopicLead', {
              done: topics.filter((topic) => topic.status === 'done').length,
              total: topics.length,
            })}
          </Text>
        </>
      }
    >
      {(close) => (
        <ScrollView className="mt-3" contentContainerClassName="gap-2 px-6 pb-6">
          {topics.map((topic, i) => {
            const told = answerTopics.find((a) => a.key === topic.key)?.answers ?? [];
            const answered = answeredQuestions(told, mainCount(topic));
            const here = i === current;
            return (
              <Pressable
                key={topic.key}
                accessibilityRole="button"
                accessibilityState={{ selected: here }}
                onPress={() => {
                  close();
                  if (!here) onChoose(i);
                }}
                className={`min-h-14 flex-row items-center gap-3 rounded-box border-2 px-4 py-3 ${here ? 'border-primary bg-primary/10' : 'border-transparent bg-base-200 active:bg-base-300'}`}
              >
                <TopicMark
                  status={
                    topic.status === 'done'
                      ? answered < TOPIC_QUESTIONS
                        ? 'started'
                        : 'done'
                      : here
                        ? 'next'
                        : 'todo'
                  }
                />
                <Text variant="body" className={`flex-1 ${here ? 'font-sans-bold' : ''}`}>
                  {topic.title}
                </Text>
                {topic.status === 'done' && <TopicBar answered={answered} />}
                {!here && <Icon name="chevronRight" size={16} />}
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Sheet>
  );
}

/**
 * "Passer ikke?" (M9): hvorfor et opfølgende spørgsmål ikke passer. Grunden
 * gemmes til admin, og spørgsmålet forsvinder. Kun "Andet" har et tekstfelt.
 */
export function ReportSheet({
  question,
  onSend,
  onClose,
}: {
  question: string;
  onSend: (reason: FollowUpReportReason, note: string | undefined) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [reason, setReason] = useState<FollowUpReportReason | null>(null);
  const [note, setNote] = useState('');
  return (
    <Sheet
      onClose={onClose}
      header={
        <>
          <Text variant="h3" accessibilityRole="header">
            {t('interview.report.title')}
          </Text>
          <Text variant="bodySm" muted className="mt-1">
            “{question}”
          </Text>
        </>
      }
    >
      {(close) => (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-6 pb-6 pt-4">
          <View accessibilityRole="radiogroup" className="gap-2">
            {FollowUpReportReasonSchema.options.map((option) => {
              const checked = reason === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  onPress={() => setReason(option)}
                  className={`flex-row items-center gap-3 rounded-box border px-4 py-3 ${checked ? 'border-primary bg-base-200' : 'border-base-300'}`}
                >
                  <View className="h-5 w-5 items-center justify-center rounded-full border-2 border-primary">
                    {checked && <View className="h-2.5 w-2.5 rounded-full bg-primary" />}
                  </View>
                  <Text variant="body" className="flex-1">
                    {t(`interview.report.reason.${option}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {reason === 'other' && (
            <TextInput
              value={note}
              onChangeText={setNote}
              maxLength={FOLLOW_UP_REPORT_NOTE_MAX}
              multiline
              placeholder={t('interview.report.notePlaceholder')}
              placeholderTextColor={`${colors.baseContent}99`}
              accessibilityLabel={t('interview.report.notePlaceholder')}
              className="min-h-24 rounded-input border border-field bg-base-100 px-3 py-3 font-sans text-[17px] text-base-content"
              textAlignVertical="top"
            />
          )}
          <Text variant="bodySm" muted>
            {t('interview.report.lead')}
          </Text>
          <Button
            label={t('interview.report.send')}
            disabled={!reason}
            onPress={() => {
              if (!reason) return;
              onSend(reason, reason === 'other' && note.trim() ? note.trim() : undefined);
              close();
            }}
          />
        </ScrollView>
      )}
    </Sheet>
  );
}

// Illustrationen til den måde, der skiftes til. Den ligger på webappen, så
// appen ikke skal have en kopi; den brede måde har ingen.
const SHAPE_IMAGES: Partial<Record<TopicShape, string>> = {
  open: `${appUrl}/interview/freespeak.png`,
};

/**
 * Bekræfter skiftet af bogens måde at fortælle på og siger, hvad det gælder:
 * kun de emner, man ikke er begyndt på.
 */
export function ShapeSheet({
  to,
  startedTopic,
  pending,
  failed,
  onConfirm,
  onClose,
}: {
  to: TopicShape;
  // Titlen på det emne, man står i, når det har svar; ellers null.
  startedTopic: string | null;
  pending: boolean;
  failed: boolean;
  // done lukker arket, når skiftet er gemt.
  onConfirm: (done: () => void) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const image = SHAPE_IMAGES[to];
  return (
    <Sheet onClose={onClose}>
      {(close) => (
        <ScrollView contentContainerClassName="px-6 pb-6 pt-2">
          {image && (
            <Image
              source={{ uri: image }}
              accessible={false}
              resizeMode="cover"
              className="aspect-[16/10] w-full rounded-box"
            />
          )}
          <Text variant="h1" accessibilityRole="header" className={`text-[26px] leading-[32px] ${image ? 'mt-6' : ''}`}>
            {t(`interview.shape.${to}.title`)}
          </Text>
          <Text variant="body" className="mt-3">
            {t(`interview.shape.${to}.text`)}
          </Text>
          <View className="mt-4 rounded-box bg-base-200 px-4 py-3">
            <Text variant="bodySm" muted>
              {startedTopic ? t('interview.shape.scopeStarted', { topic: startedTopic }) : t('interview.shape.scope')}
            </Text>
          </View>
          {failed && (
            <View className="mt-4">
              <Alert message={t('flow.error')} />
            </View>
          )}
          <View className="mt-6 gap-2">
            <Button label={t(`interview.shape.${to}.button`)} loading={pending} onPress={() => onConfirm(close)} />
            <Button variant="ghost" label={t('interview.shape.cancel')} onPress={close} />
          </View>
        </ScrollView>
      )}
    </Sheet>
  );
}
