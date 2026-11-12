import type { useI18n } from '../i18n/i18n';

/**
 * Emnets hovedspørgsmål, som det blev stillet i interviewet. Bøger fra før
 * hovedspørgsmålene har intet, så står der "Fortæl om <titel>".
 */
export function topicQuestion(
  topic: { title: string; question: string | null },
  t: ReturnType<typeof useI18n>['t'],
): string {
  return topic.question ?? t('interview.question', { topic: lowerFirst(topic.title) });
}

// Emnetitlen står midt i en sætning ("Fortæl om hjemmet").
function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}
