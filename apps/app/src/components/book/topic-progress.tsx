import { WORDS_PER_MINUTE } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';

/**
 * Hvor langt et emne er, op til emnets mål i minutter (topicEnoughMinutes i
 * shared: bogens minutter delt på emnerne). Er alle svar under emnet skrevet, tælles i ord i stedet for minutter. Bruges af stregerne i
 * interviewet, overblikket og "Dine svar", så de altid siger det samme.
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
    // Hvor meget der mangler. Aldrig "0" før stregerne er fyldt.
    leftMinutes: Math.max(1, Math.ceil(goal - minutes)),
    leftWords: Math.max(1, goalWords - words),
  };
}

// Tre små streger, der fyldes efter, hvor meget der er fortalt under emnet, op
// til emnets mål (goal): hver streg er en tredjedel. Er der nok, er alle tre
// fyldt. Stregerne er kun vejledende og låser ikke noget: man kan altid
// fortælle mere. Med n får de en tekst til skærmlæsere og et tip ved hover;
// uden n er de pynt ved siden af en tekst, der siger det samme.
export function TopicBar({
  n,
  minutes,
  written,
  goal,
}: {
  n?: number;
  minutes: number;
  written: boolean;
  goal: number;
}) {
  const { t } = useI18n();
  const p = topicProgress(minutes, written, goal);
  const label =
    n === undefined
      ? undefined
      : p.enough
        ? t('answers.ringEnough', { n })
        : written
          ? t('answers.ringWords', { n, words: p.words, goal: p.goalWords })
          : t('answers.ring', { n, minutes: p.minutes, goal: p.goalMinutes });
  // Tippet siger, hvor meget der mangler: i minutter, når der er talt, og i
  // ord, når alt er skrevet.
  const tip = p.enough
    ? t('answers.ringTipEnough')
    : written
      ? t('answers.ringTipWords', { left: p.leftWords })
      : t('answers.ringTip', { left: p.leftMinutes });
  return (
    <span
      {...(n === undefined
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': label, 'data-tip': tip })}
      className={`flex shrink-0 items-center gap-1 ${n === undefined ? '' : 'tooltip before:text-sm before:font-medium'}`}
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-4 overflow-hidden rounded-full bg-base-300">
          <span
            className="block h-full rounded-full bg-primary"
            style={{ width: `${Math.min(1, Math.max(0, p.share * 3 - i)) * 100}%` }}
          />
        </span>
      ))}
    </span>
  );
}
