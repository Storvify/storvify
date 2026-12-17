import { answerMainAsk, answerSourceParts, bookPath, mainQuestionOf, type Answer, type Ask, type BookStory } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Sheet } from '../../components/ui/sheet';

/**
 * Det, man har fortalt under emnet (webbens ToldSheet): tråden med
 * spørgsmålene og deres svar, og nederst de spørgsmål, der ikke er fortalt om
 * endnu. Som på en telefon på web kopieres og slettes der ikke her; det sker
 * i "Dine svar".
 */
export function ToldSheet({
  id,
  topic,
  mains,
  answers,
  open: unanswered,
  onPick,
  onClose,
}: {
  id: string;
  topic: BookStory['topics'][number];
  // Teksten til hvert af emnets hovedspørgsmål.
  mains: string[];
  answers: Answer[];
  // Emnets spørgsmål, der ikke er fortalt om endnu.
  open: Ask[];
  // Vælger et spørgsmål som det, man svarer på.
  onPick: (question: Ask) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState<string | null>(null);
  // Svarene samlet under det spørgsmål, de svarer på, i den rækkefølge
  // spørgsmålene først blev besvaret.
  const groups: { question: string; answers: Answer[] }[] = [];
  for (const answer of answers) {
    const main = mainQuestionOf(answer);
    const pick = answer.followUp ?? (main === null ? undefined : answerMainAsk(answer, main, mains[main] ?? ''));
    const asked = pick?.text || answer.question || '';
    const group = groups.find((item) => item.question === asked);
    if (group) group.answers.push(answer);
    else groups.push({ question: asked, answers: [answer] });
  }

  return (
    <Sheet
      full
      onClose={onClose}
      header={
        <Text variant="h3" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {topic.title}
        </Text>
      }
    >
      {(close) => (
        <ScrollView className="mt-3 flex-1 border-t border-base-300" contentContainerClassName="gap-4 px-5 py-4">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-row items-center gap-2">
              <Text variant="label" muted>
                {t('interview.toldTitle')}
              </Text>
              <View className="rounded-full bg-base-200 px-2">
                <Text className="font-sans-bold text-[13px] leading-[20px]">{answers.length}</Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('interview.toldEdit')}
              onPress={() => {
                close();
                router.push(bookPath(id, 'answers', topic.key) as Href);
              }}
              hitSlop={8}
              className="h-10 w-10 items-center justify-center rounded-full active:bg-base-200"
            >
              <Icon name="pencil" size={16} />
            </Pressable>
          </View>

          {groups.map((group, g) => (
            <View key={group.question} className={g > 0 ? 'border-t border-base-300 pt-4' : ''}>
              <Row kind="question" line>
                <Text variant="body" className="pb-3 pt-1 font-sans-bold">
                  {group.question}
                </Text>
              </Row>
              {group.answers.map((answer, a) => (
                <Row key={answer.id} kind={answer.kind === 'text' ? 'text' : 'voice'} line={a < group.answers.length - 1}>
                  <Folded
                    head={answerSourceParts(answer, t, locale)}
                    text={answer.failed ? null : answer.text}
                    open={expanded === answer.id}
                    onToggle={() => setExpanded(expanded === answer.id ? null : answer.id)}
                  >
                    {answer.failed ? (
                      <Text variant="bodySm" className="text-error">
                        {t('answers.failedShort')}
                      </Text>
                    ) : (
                      <View className="flex-row items-center gap-2">
                        <ActivityIndicator size="small" color={colors.baseContent} />
                        <Text variant="bodySm" muted>
                          {t('answers.transcribing')}
                        </Text>
                      </View>
                    )}
                  </Folded>
                </Row>
              ))}
            </View>
          ))}

          {/* Et tryk gør spørgsmålet til overskriften i interviewet og lukker arket. */}
          {unanswered.length > 0 && (
            <View className="gap-2 border-t border-base-300 pt-5">
              <Text variant="label" muted>
                {t('interview.toldOpen')}
              </Text>
              {unanswered.map((question) => (
                <Pressable
                  key={question.id}
                  accessibilityRole="button"
                  onPress={() => {
                    onPick(question);
                    close();
                  }}
                  className="flex-row items-center gap-3 rounded-box border border-base-300 bg-base-100 px-4 py-3 active:bg-base-200"
                >
                  <Text variant="body" className="flex-1 font-sans-bold">
                    {question.text}
                  </Text>
                  <Icon name="mic" size={16} />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}

// Én række i tråden: margenen med mærket (spørgsmål, mikrofon for indtalt,
// blyant for skrevet) og stregen ned til næste række.
function Row({ kind, line, children }: { kind: 'voice' | 'text' | 'question'; line: boolean; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View className="flex-row gap-3">
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="w-8 items-center">
        {kind === 'question' && (
          <View className="h-8 w-8 items-center justify-center rounded-full bg-base-content">
            <Icon name="help" size={16} color={colors.base100} />
          </View>
        )}
        {kind === 'voice' && (
          <View className="h-8 w-8 items-center justify-center rounded-full bg-primary/10">
            <Icon name="mic" size={16} color={colors.primary} />
          </View>
        )}
        {kind === 'text' && (
          <View className="h-8 w-8 items-center justify-center rounded-full border border-base-300">
            <Icon name="pencil" size={16} />
          </View>
        )}
        {line && <View className="w-px flex-1 bg-base-300" />}
      </View>
      <View className="min-w-0 flex-1">{children}</View>
    </View>
  );
}

// Et svar foldet sammen til to linjer. Kun et svar, der er længere, kan foldes ud.
function Folded({
  head,
  text,
  open,
  onToggle,
  children,
}: {
  // Hvordan svaret blev til, i dele, der skilles med luft.
  head: string[];
  text: string | null;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const [long, setLong] = useState(false);
  const content = (
    <>
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row flex-wrap gap-x-3">
          {head.map((part) => (
            <Text key={part} variant="bodySm" muted className="text-[13px] leading-[18px]">
              {part}
            </Text>
          ))}
        </View>
        {long && (
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <Icon name="chevronDown" size={16} />
          </View>
        )}
      </View>
      {text === null ? (
        children
      ) : (
        <View>
          <Text variant="body" numberOfLines={open ? undefined : 2}>
            {text}
          </Text>
          {/* Usynlig kopi uden loft, der måler, om svaret er længere end to linjer. */}
          <Text
            variant="body"
            accessible={false}
            importantForAccessibility="no"
            pointerEvents="none"
            className="absolute inset-x-0 top-0 opacity-0"
            onTextLayout={(event) => setLong(event.nativeEvent.lines.length > 2)}
          >
            {text}
          </Text>
        </View>
      )}
    </>
  );
  if (!long) return <View className="gap-1 pb-3 pt-1.5">{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      className="-mx-2 gap-1 rounded-lg px-2 pb-3 pt-1.5 active:bg-base-200"
    >
      {content}
    </Pressable>
  );
}
