import { answeredMainQuestions, type BookAnswers, type BookStory, type TopicFollowUp } from '@storvify/shared';
import type { Translate } from '../i18n/i18n';

type StoryTopic = BookStory['topics'][number];
/**
 * Emnets hovedspørgsmål, som det blev stillet i interviewet. Bøger fra før
 * hovedspørgsmålene har intet, så står der "Fortæl om <titel>".
 */
function topicQuestion(topic: { title: string; question: string | null }, t: Translate): string {
  return topic.question ?? t('interview.question', { topic: lowerFirst(topic.title) });
}

/**
 * Emnets hovedspørgsmål i den rækkefølge, de stilles, med tekst. En ældre api
 * sender ikke listen; så er det emnets ene spørgsmål.
 */
export function mainQuestions(topic: StoryTopic, t: Translate) {
  const list: StoryTopic['mainQuestions'] =
    topic.mainQuestions.length > 0
      ? topic.mainQuestions
      : [{ text: topic.question, subtopic: null, prompts: topic.prompts, options: [], reserves: [] }];
  return list.map((main) => ({ ...main, text: main.text ?? topicQuestion(topic, t) }));
}

/** Hvor mange hovedspørgsmål emnet har (answeredQuestions i shared). Mindst ét. */
export function mainCount(topic: StoryTopic | undefined): number {
  return Math.max(1, topic?.mainQuestions.length ?? 0);
}

/**
 * Et spørgsmål, man kan svare på: et af emnets hovedspørgsmål (`main` er
 * nummeret, 0 er det første) eller et opfølgende spørgsmål. Et hovedspørgsmål
 * har id'et main-<nummer>, så de to slags kan stå i samme liste. Et
 * reservespørgsmål fra banken står i stedet for hovedspørgsmålet `main` og
 * tæller som svar på det; `reserveId` er dets id i banken.
 */
type MainAsk = { id: string; kind: 'main'; main: number; text: string; reserveId?: string };
export type Ask = TopicFollowUp | MainAsk;

export const mainAsk = (main: number, text: string): MainAsk => ({ id: `main-${main}`, kind: 'main', main, text });

export const reserveAsk = (main: number, reserveId: string, text: string): MainAsk => ({
  id: `reserve-${reserveId}`,
  kind: 'main',
  main,
  text,
  reserveId,
});

/** Felterne i et nyt svar, der siger, hvilket spørgsmål det er givet til. */
export function askInput(ask: Ask | null | undefined): {
  followUpId: string | undefined;
  questionIndex: number | undefined;
  reserveQuestionId: string | undefined;
} {
  return ask?.kind === 'main'
    ? { followUpId: undefined, questionIndex: ask.main, reserveQuestionId: ask.reserveId }
    : { followUpId: ask?.id, questionIndex: undefined, reserveQuestionId: undefined };
}

/** Spørgsmålet, et svar er givet til, når det er et hovedspørgsmål eller en reserve til det. */
export function answerMainAsk(
  answer: { reserve: { id: string; text: string } | null },
  main: number,
  mainText: string,
): MainAsk {
  return answer.reserve ? reserveAsk(main, answer.reserve.id, answer.reserve.text) : mainAsk(main, mainText);
}

/** Emnets hovedspørgsmål uden svar, i rækkefølge. */
export function openMainAsks(topic: StoryTopic, answers: BookAnswers['topics'][number]['answers'], t: Translate): MainAsk[] {
  const answered = answeredMainQuestions(answers);
  return mainQuestions(topic, t).flatMap((main, i) => (answered.has(i) ? [] : [mainAsk(i, main.text)]));
}

/** Mærket over et spørgsmål: "Spørgsmål 2" eller slagsen for et opfølgende. */
export function askLabel(ask: Ask, t: Translate): string {
  return ask.kind === 'main'
    ? t('interview.mainQuestionN', { n: ask.main + 1 })
    : t(`interview.followUp.${ask.kind}`);
}

/** Mærkets farve, den samme i interviewet og i "Dine svar". */
export const ASK_BADGE = { main: 'badge-neutral', deeper: 'badge-primary', new_angle: 'badge-accent' } as const;

// Emnetitlen står midt i en sætning ("Fortæl om hjemmet").
function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}
