import { TOPIC_QUESTIONS, WORDS_PER_MINUTE } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';

/**
 * Hvor langt et emne er, op til emnets mål i minutter (topicEnoughMinutes i
 * shared: bogens minutter delt på emnerne). Er alle svar under emnet skrevet, tælles i ord i stedet for minutter. Bruges af bjælken over
 * mikrofonen i interviewet.
 */
export function topicProgress(minutes: number, written: boolean, goal: number) {
  const share = Math.min(1, minutes / goal);
  const words = Math.round(minutes * WORDS_PER_MINUTE);
  const goalWords = Math.round(goal * WORDS_PER_MINUTE);
  return {
    share,
    enough: share >= 1,
    written,
    minutes: Math.round(minutes),
    words,
    goalWords,
    // Målet vist i hele minutter, rundet op som det, der mangler.
    goalMinutes: Math.ceil(goal),
    // Hvor meget der mangler. Aldrig "0" før målet er nået.
    leftMinutes: Math.max(1, Math.ceil(goal - minutes)),
    leftWords: Math.max(1, goalWords - words),
  };
}

// Tre små streger for emnets tre spørgsmål (TOPIC_QUESTIONS i shared):
// hovedspørgsmålet og to opfølgende. En streg fyldes for hvert besvaret
// spørgsmål. Med n får de en tekst til skærmlæsere og et tip ved hover; uden
// n er de pynt ved siden af en tekst, der siger det samme.
export function TopicBar({ n, answered }: { n?: number; answered: number }) {
  const { t } = useI18n();
  const done = Math.min(answered, TOPIC_QUESTIONS);
  const left = TOPIC_QUESTIONS - done;
  return (
    <span
      {...(n === undefined
        ? { 'aria-hidden': true }
        : {
            role: 'img',
            'aria-label': t('topicBar.label', { n, done, total: TOPIC_QUESTIONS }),
            'data-tip': left === 0 ? t('topicBar.tipDone') : t('topicBar.tip', { left }),
          })}
      className={`flex shrink-0 items-center gap-1 ${n === undefined ? '' : 'tooltip before:text-sm before:font-medium'}`}
    >
      {Array.from({ length: TOPIC_QUESTIONS }, (_, i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i < done ? 'bg-primary' : 'bg-base-300'}`} />
      ))}
    </span>
  );
}
