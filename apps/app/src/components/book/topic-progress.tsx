import type { CSSProperties } from 'react';
import { TOPIC_QUESTIONS, WORDS_PER_MINUTE, type TopicStatus } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon } from '../icons';

const RING = 2 * Math.PI * 12;

/**
 * Hvor langt et emne er, op til emnets mål i minutter (topicEnoughMinutes i
 * shared: bogens minutter delt på emnerne). Er alle svar under emnet skrevet,
 * tælles i ord i stedet for minutter. Bruges kun af ringen nedenfor
 * (TopicRing); bjælken (TopicBar) tæller spørgsmål.
 */
function topicProgress(minutes: number, written: boolean, goal: number) {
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
// n er de pynt ved siden af en tekst, der siger det samme. current er det
// spørgsmål, man er på i interviewet (1-3): er det ikke besvaret endnu, er
// dets streg halvt tonet, så "i gang" ikke ligner "besvaret". filled siger,
// hvilke streger der er fyldt, når de følger hovedspørgsmålene i stedet for
// at fyldes fra venstre.
export function TopicBar({
  n,
  answered,
  current,
  filled,
}: {
  n?: number;
  answered: number;
  current?: number;
  filled?: readonly boolean[];
}) {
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
        <span
          key={i}
          className={`h-1.5 w-4 overflow-hidden rounded-full ${i + 1 === current ? 'bg-primary/40' : 'bg-base-content/15'}`}
        >
          <span
            className={`sv-stroke block h-full rounded-full bg-primary ${(filled ? filled[i] : i < done) ? '' : '-translate-x-full'}`}
          />
        </span>
      ))}
    </span>
  );
}

// En ring, der fyldes efter, hvor meget der er fortalt under emnet, op til
// emnets mål (goal). Er der nok, er den fyldt ud med et flueben. Ringen er
// kun vejledende og låser ikke noget. Nummeret står kun i skærmlæserens tekst.
// Uden n er ringen pynt ved siden af en tekst, der siger det samme.
export function TopicRing({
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
  // Tipboksen siger, hvor meget der mangler: i minutter, når der er talt, og i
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
      className={`relative flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${n === undefined ? '' : 'tooltip before:text-sm before:font-medium'} ${p.enough ? 'bg-primary text-primary-content' : 'bg-base-100'}`}
    >
      {!p.enough && (
        <svg viewBox="0 0 28 28" aria-hidden className="absolute inset-0 size-7 -rotate-90">
          <circle
            cx="14"
            cy="14"
            r="12"
            fill="none"
            strokeWidth="2.5"
            className="stroke-base-300 dark:stroke-base-content/40"
          />
          {p.share > 0 && (
            <circle
              cx="14"
              cy="14"
              r="12"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${RING * p.share} ${RING}`}
              style={{ '--sv-arc': `${RING * p.share}px` } as CSSProperties}
              className="sv-ring stroke-primary"
            />
          )}
        </svg>
      )}
      {p.enough && <CheckIcon className="size-4" />}
    </span>
  );
}

// Emnets status fra api'en, "next" for det emne, interviewet fortsætter med,
// eller "started" for et emne med svar, hvor ikke alle spørgsmål er besvaret.
export function TopicMark({ status }: { status: TopicStatus | 'next' | 'started' }) {
  if (status === 'done') {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-3.5" />
      </span>
    );
  }
  // Prikken i ringen viser emnet, man er på eller fortsætter med, og emner,
  // der har svar, men ikke til alle spørgsmål. Færdige emner har flueben.
  if (status === 'active' || status === 'started' || status === 'next') {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-primary">
        <span className="size-2 rounded-full bg-primary" />
      </span>
    );
  }
  return <span className="size-6 shrink-0 rounded-full border border-base-300 bg-base-100 dark:border-base-content/40" />;
}
