import { BOOK_ENOUGH_SHARE } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';

// Hvor fuld bogen er, til et lyst kort: procenten som det store tal og bjælken
// med mærket ved "nok til en bog". Tallet kommer fra bookTotals
// (lib/book-progress.ts). Bruges i kortet i "Overblik" og i "Din bog" i "Dine
// svar".
export function BookProgress({ percent }: { percent: number }) {
  const { t } = useI18n();
  return (
    <>
      <p className="flex items-baseline gap-2">
        <span className="text-[32px] leading-none font-bold tabular-nums">
          {t('progress.percent', { percent })}
        </span>
        <span className="text-[15px] sv-muted">{t('story.ofFullBook')}</span>
      </p>
      <div className="relative mt-3.5 pb-7">
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('answers.fillLabel', { percent, mark: BOOK_ENOUGH_SHARE * 100 })}
          className="h-2 w-full overflow-hidden rounded-full bg-base-content/15"
        >
          <div className="sv-fill h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
        <span
          aria-hidden
          style={{ left: `${BOOK_ENOUGH_SHARE * 100}%` }}
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
        >
          <span className="-mt-1 h-4 w-[3px] rounded-full bg-primary ring-2 ring-base-200" />
          <span className="mt-1 text-xs whitespace-nowrap sv-muted">{t('answers.mark')}</span>
        </span>
      </div>
    </>
  );
}

// Detaljerne under bjælken i "Din bog" i "Dine svar": emner, spørgsmål, ord og
// minutter, to og to. "Overblik" viser dem ikke, så der ikke står for mange tal.
export function BookStats({
  told,
  topics,
  questions,
  questionsTotal,
  words,
  minutes,
}: {
  told: number;
  topics: number;
  questions: number;
  questionsTotal: number;
  words: number;
  minutes: number;
}) {
  const { t, locale } = useI18n();
  const stats = [
    [t('answers.statTopics'), t('answers.topicsValue', { done: told, total: topics })],
    [t('answers.statQuestions'), t('answers.topicsValue', { done: questions, total: questionsTotal })],
    [t('answers.statWords'), words.toLocaleString(locale)],
    [t('answers.statTold'), t('answers.minutes', { count: minutes })],
  ];
  return (
    <dl className="mt-2 grid grid-cols-2 gap-2">
      {stats.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-base-100 px-3 py-2">
          <dt className="text-[13px] sv-muted">{label}</dt>
          <dd className="text-[17px] font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
