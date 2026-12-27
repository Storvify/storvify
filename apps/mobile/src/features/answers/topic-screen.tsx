import {
  useBook,
  useBookAnswers,
  useBookStory,
  useRetryTranscription,
  useUpdateAnswer,
} from '@storvify/api-client';
import {
  answeredQuestions,
  answerMainAsk,
  answerSourceParts,
  answerWhen,
  bookPath,
  countWords,
  followUpQueue,
  mainAsk,
  mainCount,
  mainQuestionOf,
  mainQuestions,
  openMainAsks,
  TOPIC_QUESTIONS,
  type Answer,
  type Ask,
  type BookAnswers,
  type BookStory,
} from '@storvify/shared';
import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useFocusEffect, useNavigation, usePreventRemove, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { useTheme } from '../../lib/theme';
import { TopicBar } from '../interview/topic-progress';
import { loadDraft } from '../recording';
import { AddText } from './add-text';
import { AnswerMenu, UnsavedSheet } from './answer-sheets';
import { BackTo } from './back-to';
import { HelpButton, HelpSheet } from './help-sheet';
import { NextQuestion } from './next-question';
import { TellMore } from './tell-more';
import { TextArea } from './text-area';
import { ThreadRow } from './thread-row';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';
import { usePageGutter } from '../../lib/tablet';

type Topic = BookAnswers['topics'][number];

// Spørgsmålet, et af emnets hovedspørgsmål eller et opfølgende, og de afsnit,
// der er fortalt til det. ask er null for et opfølgende spørgsmål, en ældre
// api ikke har sendt med.
type QuestionGroup = { key: string; ask: Ask | null; question: string | null; answers: Answer[] };

/**
 * Svarene i ét emne (AnswerTopic i webbens pages/book/answers.tsx på
 * mobilbredde): én tråd, hvor hvert afsnit kan rettes, kopieres og slettes, og
 * man kan fortælle eller skrive mere til hvert spørgsmål.
 */
export function TopicScreen({ id, topicKey }: { id: string; topicKey: string }) {
  const { locale } = useI18n();
  const { session } = useSession();
  const { data: book, isPending, error } = useBook(id);
  const answers = useBookAnswers(id, locale);
  const story = useBookStory(id, locale);

  if (isPending || answers.isPending || story.isPending || !session) return <Loading />;
  if (error || answers.error || story.error) return <Redirect href="/" />;
  const { topics, editable } = answers.data;
  const topic = topics.find((item) => item.key === topicKey);
  if (!topic || topic.answers.length === 0) return <BackTo href={bookPath(id, 'answers')} />;

  // Det næste emne, der er fortalt om, så man kan læse svarene igennem ét for ét.
  const next = topics.slice(topics.indexOf(topic) + 1).find((item) => item.answers.length > 0);
  return (
    <TopicEditor
      id={id}
      bookId={book.id}
      userId={session.user.id}
      topic={topic}
      asked={story.data.topics.find((item) => item.key === topicKey)}
      next={next?.key}
      editable={editable}
    />
  );
}

function TopicEditor({
  id,
  bookId,
  userId,
  topic,
  asked,
  next,
  editable,
}: {
  // id er bogen i adressen; kladderne gemmes under uuid'en (bookId).
  id: string;
  bookId: string;
  userId: string;
  topic: Topic;
  asked: BookStory['topics'][number] | undefined;
  next: string | undefined;
  editable: boolean;
}) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const navigation = useNavigation();
  const update = useUpdateAnswer(id);
  const removal = useUpdateAnswer(id);
  const retry = useRetryTranscription(id);

  // Kun de afsnit, der er rettet i. Resten viser svarets tekst, så et nyt svar
  // kommer med, uden at rettelserne forsvinder. Et tømt felt er et slettet afsnit.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftOf = (answer: Answer) => drafts[answer.id] ?? answer.text ?? '';
  const changed = topic.answers.filter((answer) => answer.text !== null && draftOf(answer).trim() !== answer.text);
  const [editing, setEditing] = useState<string[]>([]);

  // Gemmer de rettede afsnit. Svarer om alt er gemt.
  async function persist() {
    try {
      for (const answer of changed) {
        await update.mutateAsync({ answerId: answer.id, input: { text: draftOf(answer).trim() } });
      }
      setDrafts({});
      return true;
    } catch {
      return false; // Fejlen vises fra update.isError.
    }
  }

  // Går man tilbage (knappen, et swipe eller Androids tilbageknap) med
  // rettelser, der ikke er gemt, spørges der først. Åbner man interviewet oven
  // på, bliver rettelserne stående her.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const allowLeave = usePreventRemove(editable && changed.length > 0, ({ repeat }) => setLeave(() => repeat));
  async function save() {
    if (!(await persist())) return;
    allowLeave();
    router.dismissTo(bookPath(id, 'answers') as Href);
  }

  // Det, der fortælles til lige nu. Så står optagelsen i bunden.
  const [telling, setTelling] = useState<{ question: Ask | null } | null>(null);
  // Nøglen på det spørgsmål, man skriver mere til.
  const [writingTo, setWritingTo] = useState<string | null>(null);
  // Hvor mange gange "Et andet spørgsmål" er trykket.
  const [skip, setSkip] = useState(0);
  const [help, setHelp] = useState(false);
  const [menuFor, setMenuFor] = useState<Answer | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  useEffect(() => {
    if (!copiedId) return;
    const timer = setTimeout(() => setCopiedId(null), 1600);
    return () => clearTimeout(timer);
  }, [copiedId]);

  // En optagelse, der ikke blev gemt, hentes ind i interviewet. Ligger der en
  // til emnet, fortsætter man dér, så en ny ikke skriver over den.
  const [hasDraft, setHasDraft] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadDraft({ userId, bookId, topicKey: topic.key }).then((saved) => {
        if (active) setHasDraft(saved !== null);
      });
      return () => {
        active = false;
      };
    }, [userId, bookId, topic.key]),
  );

  // Spørgsmålene med deres afsnit, ældste først, i den rækkefølge de første
  // gang blev besvaret. Hovedspørgsmål uden svar står til sidst. Tomme svar
  // (en tavs optagelse eller et slettet afsnit) vises ikke.
  const mains = asked ? mainQuestions(asked, t) : [];
  const shown = topic.answers.filter((answer) => answer.text === null || answer.text.trim() !== '');
  const written = shown.filter((answer) => answer.text !== null);
  const failed = topic.answers.filter((answer) => answer.failed);
  const groups: QuestionGroup[] = [];
  for (const answer of shown) {
    const main = mainQuestionOf(answer);
    const ask: Ask | null =
      answer.followUp ?? (main === null ? null : answerMainAsk(answer, main, mains[main]?.text ?? ''));
    const key = ask?.id ?? answer.question ?? '';
    const group = groups.find((item) => item.key === key);
    if (group) group.answers.push(answer);
    else groups.push({ key, ask, question: ask?.text || answer.question, answers: [answer] });
  }
  for (const [i, main] of mains.entries()) {
    if (!groups.some((group) => group.key === `main-${i}`))
      groups.push({ key: `main-${i}`, ask: mainAsk(i, main.text), question: main.text, answers: [] });
  }
  // Et spørgsmål med svar er foldet sammen, til man åbner det. Indtil
  // brugeren selv åbner eller lukker et, står det første med svar åbent.
  const [openedKeys, setOpened] = useState<string[] | null>(null);
  const opened = openedKeys ?? groups.filter((group) => group.answers.length > 0).slice(0, 1).map((group) => group.key);
  const show = (key: string) => setOpened(opened.includes(key) ? opened : [...opened, key]);
  const toggle = (key: string) =>
    setOpened(opened.includes(key) ? opened.filter((item) => item !== key) : [...opened, key]);
  const tellingTo = telling === null ? null : (telling.question?.id ?? 'main-0');

  // Næste spørgsmål er emnets første hovedspørgsmål uden svar. Derefter står
  // de opfølgende i kø, skiftevis uddybende og ny retning.
  const answered = Math.min(answeredQuestions(topic.answers, mainCount(asked)), TOPIC_QUESTIONS);
  const openMains = asked ? openMainAsks(asked, topic.answers, t) : [];
  const queue: Ask[] =
    openMains.length > 0
      ? openMains
      : followUpQueue(
          (asked?.followUps ?? []).filter(
            (question) => !shown.some((answer) => answer.followUp?.id === question.id),
          ),
          shown.flatMap((answer) => (answer.followUp ? [answer.followUp.kind] : [])),
        );
  const nextQuestion = queue[skip % Math.max(1, queue.length)];

  // Ligger interviewet under i stakken, kan det have en optagelse på pause.
  const interviewBelow = () =>
    navigation.getState()?.routes.some((route) => route.name === 'books/[id]/interview') ?? false;

  // Åbner interviewet på et spørgsmål. Venter der en optagelse, går man tilbage
  // til det interview, der allerede er åbent, så to ikke deler den.
  function openInterview(question: Ask | null, write = false) {
    const at = !question
      ? ''
      : question.kind === 'main'
        ? `&main=${question.main}`
        : `&question=${question.id}`;
    const href = `${bookPath(id, 'interview')}?topic=${topic.key}${at}${write ? '&write=1' : ''}` as Href;
    if (hasDraft || interviewBelow()) router.dismissTo(href);
    else router.push(href);
  }

  function record(group: QuestionGroup) {
    setWritingTo(null);
    // En ny optagelse ville slette den, der venter.
    if (hasDraft || interviewBelow()) return openInterview(group.ask);
    setTelling({ question: group.ask });
    // Spørgsmålet bliver stående åbent, så det nye afsnit kan ses bagefter.
    show(group.key);
  }

  async function remove(answer: Answer) {
    try {
      await removal.mutateAsync({ answerId: answer.id, input: { text: '' } });
      setDrafts(({ [answer.id]: _gone, ...rest }) => rest);
      return true;
    } catch {
      return false; // Fejlen vises i arket fra removal.isError.
    }
  }

  async function retryFailed() {
    try {
      for (const answer of failed) await retry.mutateAsync(answer.id);
    } catch {
      // Fejlen vises fra retry.isError.
    }
  }

  function summary(group: QuestionGroup): { text: string; error?: boolean } {
    if (group.answers.some((answer) => answer.failed)) return { text: t('answers.failedShort'), error: true };
    if (group.answers.some((answer) => answer.unclear)) return { text: t('answers.unclearShort'), error: true };
    if (group.answers.some((answer) => answer.text === null)) return { text: t('answers.transcribing') };
    return { text: t('answers.words', { count: countWords(group.answers.map(draftOf).join(' ')) }) };
  }

  const footer = { paddingBottom: Math.max(16, insets.bottom), ...gutter };

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base-100">
      <Header
        title={topic.title}
        backLabel={t('answers.toAnswers')}
        right={editable ? <HelpButton label={t('topicGuide.title')} onPress={() => setHelp(true)} /> : null}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-5 px-4 pb-8 pt-4"
        contentContainerStyle={gutter}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {editable && nextQuestion && telling === null && writingTo === null ? (
          <NextQuestion
            question={nextQuestion}
            answered={answered}
            canSwap={queue.length > 1}
            onSwap={() => setSkip(skip + 1)}
            onAnswer={(write) => openInterview(nextQuestion, write)}
          />
        ) : null}
        {editable && !nextQuestion ? (
          <View className="flex-row items-center gap-2.5">
            <TopicBar answered={answered} />
            <Text variant="bodySm" muted className="min-w-0 flex-1 font-sans-medium">
              {t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
            </Text>
          </View>
        ) : null}

        {editable ? (
          <View className="flex-row gap-2">
            <View className="pt-1">
              <Icon name="pencil" size={16} />
            </View>
            <Text variant="bodySm" muted className="min-w-0 flex-1">
              {t('answers.editHintTouch')}
            </Text>
          </View>
        ) : (
          <Text className="font-sans-bold">{t('answers.readLabel')}</Text>
        )}

        <View className="rounded-box border border-base-300 px-4 py-3">
          {groups.map((group, g) => {
            const writing = editable && writingTo === group.key;
            const tellingHere = tellingTo === group.key;
            const collapsible = group.answers.length > 0;
            const open = !collapsible || writing || tellingHere || opened.includes(group.key);
            return (
              <View key={group.key} className={g > 0 ? 'mt-2 border-t border-base-300 pt-5' : 'pt-1'}>
                <QuestionRow
                  question={group.question ?? t('answers.tellMore')}
                  line={open && (writing || tellingHere || group.answers.length > 0)}
                  open={collapsible ? open : undefined}
                  onToggle={() => toggle(group.key)}
                  preview={group.answers.map(draftOf).join(' ').trim()}
                  summary={summary(group)}
                />
                {open
                  ? group.answers.map((answer, a) => {
                      const line = a < group.answers.length - 1 || writing || tellingHere;
                      if (answer.failed) {
                        return (
                          <ThreadRow key={answer.id} kind="voice" line={line}>
                            <View className="items-start gap-2 pb-4 pt-1">
                              <Text className="text-error">{t('answers.failed')}</Text>
                              <Button
                                variant="soft"
                                label={t('answers.retry')}
                                loading={retry.isPending}
                                onPress={() => void retryFailed()}
                              />
                              {retry.isError ? (
                                <Text variant="bodySm" muted>
                                  {t('answers.retryError')}
                                </Text>
                              ) : null}
                            </View>
                          </ThreadRow>
                        );
                      }
                      if (answer.text === null) {
                        return (
                          <ThreadRow key={answer.id} kind="voice" line={line}>
                            <View className="flex-row items-center gap-2.5 pb-4 pt-0.5">
                              <Loader size={20} label={false} />
                              <Text muted>{t('answers.transcribing')}</Text>
                            </View>
                          </ThreadRow>
                        );
                      }
                      return (
                        <ThreadRow key={answer.id} kind={answer.kind === 'text' ? 'text' : 'voice'} line={line}>
                          <Paragraph
                            answer={answer}
                            // Pladsen fra det ældste, så "Afsnit 1" altid er det første, man fortalte.
                            n={written.indexOf(answer) + 1}
                            value={draftOf(answer)}
                            onChange={(value) => setDrafts((all) => ({ ...all, [answer.id]: value }))}
                            editing={editable && editing.includes(answer.id)}
                            disabled={update.isPending}
                            copied={copiedId === answer.id}
                            onMenu={() => setMenuFor(answer)}
                          />
                        </ThreadRow>
                      );
                    })
                  : null}
                {tellingHere ? (
                  <ThreadRow kind="voice" line={writing}>
                    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2.5 pb-4 pt-1">
                      <View className="h-2 w-2 rounded-full bg-error" />
                      <Text variant="bodySm" className="min-w-0 flex-1 font-sans-medium">
                        {t('answers.telling')}
                      </Text>
                    </View>
                  </ThreadRow>
                ) : null}
                {writing ? (
                  <AddText
                    id={id}
                    draftKey={{ userId, bookId, topicKey: topic.key, question: group.ask?.id ?? '' }}
                    ask={group.ask}
                    onDone={() => setWritingTo(null)}
                  />
                ) : null}
                {/* Stemmen først. Man vælger kun én ting ad gangen. */}
                {open && editable && writingTo === null && telling === null ? (
                  <View className="flex-row flex-wrap gap-2 pb-3 pl-11 pt-1">
                    <SmallButton icon="mic" label={t('answers.tellMore')} onPress={() => record(group)} />
                    <SmallButton icon="pencil" label={t('answers.write')} onPress={() => setWritingTo(group.key)} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {!editable ? (
          <View className="flex-row gap-3">
            <View className="pt-1">
              <Icon name="lock" size={20} />
            </View>
            <Text muted className="min-w-0 flex-1">
              {t('answers.lockedNote')}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Låste svar kan kun læses: bunden fører videre til næste emne eller tilbage. */}
      {!editable ? (
        <View style={footer} className="gap-2 border-t border-base-300 bg-base-100 px-4 pt-3">
          {next ? (
            <Button
              label={t('answers.next')}
              onPress={() => router.replace(bookPath(id, 'answers', next) as Href)}
            />
          ) : null}
          <Button
            variant={next ? 'ghost' : 'primary'}
            label={t('answers.toAnswers')}
            onPress={() => router.dismissTo(bookPath(id, 'answers') as Href)}
          />
        </View>
      ) : telling ? (
        <View style={footer} className="border-t border-base-300 bg-base-200 px-4 pt-4">
          <TellMore
            id={id}
            draftKey={{ userId, bookId, topicKey: topic.key }}
            title={topic.title}
            question={telling.question}
            onClose={() => setTelling(null)}
          />
        </View>
      ) : changed.length > 0 || update.isPending ? (
        // Står kun, når der er rettet noget.
        <View style={footer} className="gap-3 border-t border-base-300 bg-base-100 px-4 pt-3">
          {update.isError ? <ErrorToast message={t('answers.saveError')} /> : null}
          <Button label={t('answers.save')} loading={update.isPending} onPress={() => void save()} />
        </View>
      ) : null}

      {help ? (
        <HelpSheet
          title={t('topicGuide.title')}
          onClose={() => setHelp(false)}
          items={[
            {
              key: 'edit',
              icon: <Icon name="pencil" size={24} />,
              title: t('topicGuide.edit'),
              text: t('answers.editLabelTouch'),
            },
            {
              key: 'questions',
              icon: (
                <View className="h-8 w-8 items-center justify-center rounded-full bg-accent/15">
                  <Icon name="message" size={16} color={colors.accent} />
                </View>
              ),
              title: t('topicNext.title'),
              text: t('topicNext.help'),
            },
          ]}
        />
      ) : null}
      {menuFor ? (
        <AnswerMenu
          source={answerSourceParts(menuFor, t, locale)}
          text={draftOf(menuFor).trim()}
          editable={editable}
          deleting={removal.isPending}
          deleteFailed={removal.isError}
          onEdit={() => setEditing((ids) => [...ids, menuFor.id])}
          onCopy={() => {
            void Clipboard.setStringAsync(draftOf(menuFor).trim());
            setCopiedId(menuFor.id);
          }}
          onDelete={() => remove(menuFor)}
          onClose={() => {
            setMenuFor(null);
            removal.reset();
          }}
        />
      ) : null}
      {leave ? (
        <UnsavedSheet
          pending={update.isPending}
          failed={update.isError}
          onSave={persist}
          onDiscard={() => setDrafts({})}
          onClose={(go) => {
            setLeave(null);
            if (go) leave();
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

// Spørgsmålet over sine afsnit. Har det svar (`open` er sat), folder et tryk
// afsnittene ud og sammen; foldet sammen står starten af teksten.
function QuestionRow({
  question,
  line,
  open,
  onToggle,
  preview,
  summary,
}: {
  question: string;
  line: boolean;
  open: boolean | undefined;
  onToggle: () => void;
  preview: string;
  summary: { text: string; error?: boolean };
}) {
  if (open === undefined) {
    return (
      <ThreadRow kind="question" line={line}>
        <Text accessibilityRole="header" className="pb-3 pt-0.5 font-sans-bold">
          {question}
        </Text>
      </ThreadRow>
    );
  }
  return (
    <ThreadRow kind="question" line={line}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        className="min-h-12 flex-row items-start gap-3 pb-3 pt-0.5 active:opacity-70"
      >
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold">{question}</Text>
          {!open && preview ? (
            <Text variant="bodySm" muted numberOfLines={2} className="mt-1">
              {preview}
            </Text>
          ) : null}
          {!open ? (
            <Text variant="bodySm" muted={!summary.error} className={`mt-1 ${summary.error ? 'text-error' : ''}`}>
              {summary.text}
            </Text>
          ) : null}
        </View>
        <View className="pt-1">
          <Icon name={open ? 'chevronUp' : 'chevronDown'} size={20} />
        </View>
      </Pressable>
    </ThreadRow>
  );
}

// Ét afsnit: linjen om, hvordan det blev til, og teksten. De tre prikker
// åbner menuen, og at holde teksten inde er en genvej. Teksten bliver først et
// felt, når man har valgt Rediger, så et tryk for at rulle ikke åbner tastaturet.
function Paragraph({
  answer,
  n,
  value,
  onChange,
  editing,
  disabled,
  copied,
  onMenu,
}: {
  answer: Answer;
  n: number;
  value: string;
  onChange: (value: string) => void;
  editing: boolean;
  disabled: boolean;
  copied: boolean;
  onMenu: () => void;
}) {
  const { t, locale } = useI18n();
  return (
    <View className="pb-4">
      <View className="flex-row items-start gap-2">
        <View className="min-w-0 flex-1 flex-row flex-wrap gap-x-3 pt-1">
          {answerSourceParts(answer, t, locale).map((part) => (
            <Text key={part} variant="bodySm" muted>
              {part}
            </Text>
          ))}
          {answer.editedAt ? (
            <Text variant="bodySm" className="font-sans-medium">
              {t('answers.updated', { when: answerWhen(answer.editedAt, t, locale) })}
            </Text>
          ) : null}
          {answer.unclear ? (
            <Text variant="bodySm" className="font-sans-medium text-error">
              {t('answers.unclear')}
            </Text>
          ) : null}
          {copied ? (
            <Text variant="bodySm" accessibilityLiveRegion="polite" className="font-sans-medium">
              {t('answers.copied')}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('answers.paragraphMenu', { n })}
          onPress={onMenu}
          hitSlop={4}
          className="-mr-2 -mt-1.5 h-11 w-11 items-center justify-center rounded-full active:bg-base-200"
        >
          <Icon name="more" size={20} />
        </Pressable>
      </View>
      {editing ? (
        <TextArea
          label={t('answers.answerLabel', { n })}
          value={value}
          onChangeText={onChange}
          disabled={disabled}
        />
      ) : (
        <Pressable accessibilityRole="text" onLongPress={onMenu} className="active:opacity-70">
          <Text>{value}</Text>
        </Pressable>
      )}
    </View>
  );
}

function SmallButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-2 rounded-full bg-base-200 px-4 active:bg-base-300"
    >
      <Icon name={icon} size={18} />
      <Text variant="bodySm" className="font-sans-medium">
        {label}
      </Text>
    </Pressable>
  );
}
