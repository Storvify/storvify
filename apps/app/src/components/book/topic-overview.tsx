import type { BookTopics } from '@storvify/shared';
import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CompassIcon, MicIcon, PencilIcon, XIcon } from '../icons';

type Topic = BookTopics['topics'][number];

// Emnetrinnet i opsætningen viser emnerne som bogens indhold: ved "Hjælp mig
// på vej" de foreslåede emner som kapitler, ved "Jeg vælger selv" et kort med
// det valgte ved siden af kataloget (desktop) eller over knappen (mobil).
// Det valgte står i bogens rækkefølge; bagefter lægger brugeren emnerne i den
// rækkefølge, de vil fortælle dem (topic-order.tsx).

const chapterNumber = (index: number) => String(index + 1).padStart(2, '0');

export function BookContents({
  topics,
  onCustomize,
}: {
  topics: Topic[];
  onCustomize: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-w-0 flex-col">
      <section
        aria-labelledby="bogens-indhold"
        className="rounded-box border border-base-300 bg-base-200 px-5 pt-5 pb-1.5 lg:px-10 lg:pt-9 lg:pb-4"
      >
        <h2 id="bogens-indhold" className="sv-eyebrow">
          {t('flow.topics.contents')}
        </h2>
        <ol className="mt-3 lg:mt-5">
          {topics.map((topic, index) => (
            <li
              key={topic.key}
              className="grid grid-cols-[40px_minmax(0,1fr)] gap-1 border-t border-base-300 py-4 lg:grid-cols-[64px_minmax(0,1fr)] lg:gap-2 lg:py-5"
            >
              <span aria-hidden className="text-xl font-bold leading-snug sv-muted lg:text-2xl">
                {chapterNumber(index)}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-lg font-bold leading-snug lg:text-xl">{topic.title}</span>
                <span className="text-[15px] leading-normal sv-muted lg:text-base">
                  {topic.question}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <button
        type="button"
        onClick={onCustomize}
        className="btn btn-ghost mt-3 self-center text-base font-medium lg:self-start"
      >
        <PencilIcon className="size-[18px]" />
        {t('flow.topics.customize')}
      </button>
    </div>
  );
}

// Kun på desktop: hvad "Hjælp mig på vej" betyder i praksis.
export function HowItWorks() {
  const { t } = useI18n();
  return (
    <aside aria-labelledby="saadan" className="hidden flex-col gap-7 pt-2 lg:flex">
      <h2 id="saadan" className="sv-eyebrow">
        {t('flow.topics.how')}
      </h2>
      <HowItem icon={<MicIcon className="size-[22px]" />} name="voice" />
      <HowItem icon={<CompassIcon className="size-[22px]" />} name="order" />
      <HowItem icon={<PencilIcon className="size-5" />} name="edit" />
    </aside>
  );
}

function HowItem({ icon, name }: { icon: ReactNode; name: 'voice' | 'order' | 'edit' }) {
  const { t } = useI18n();
  const voice = name === 'voice';
  return (
    <div className="flex gap-4">
      {/* Turkis betyder stemme, så kun stemmepunktet får den. */}
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full ${voice ? 'bg-accent text-accent-content' : 'border border-base-300 bg-base-200'}`}
      >
        {icon}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[17px] font-bold">{t(`flow.topics.how.${name}.title`)}</span>
        <span className="text-[15px] leading-normal sv-muted">
          {t(`flow.topics.how.${name}.text`)}
        </span>
      </span>
    </div>
  );
}

interface SummaryProps {
  topics: Topic[];
  selected: string[];
  min: number;
  max: number;
}

// Desktop: "Din bog" ved siden af kataloget. Et emne kan fjernes herfra,
// medmindre det har svar.
export function BookSummary({
  topics,
  selected,
  min,
  max,
  onChange,
}: SummaryProps & { onChange: (selected: string[]) => void }) {
  const { t } = useI18n();
  const chosen = selected.flatMap((key) => topics.find((topic) => topic.key === key) ?? []);

  return (
    <aside
      aria-labelledby="din-bog"
      className="sticky top-20 hidden flex-col rounded-box bg-primary p-8 text-primary-content lg:flex"
    >
      <h2 id="din-bog" className="sv-eyebrow">
        {t('flow.topics.book')}
      </h2>
      <p role="status" className="mt-2 text-base sv-muted">
        {t('topics.count', { count: selected.length, min, max })}
      </p>
      {chosen.length === 0 ? (
        <p className="mt-5 text-base leading-relaxed sv-muted">{t('flow.topics.bookEmpty')}</p>
      ) : (
        <ol className="mt-5">
          {chosen.map((topic, index) => (
            <li
              key={topic.key}
              className="flex min-h-14 items-center gap-3.5 border-t border-primary-content/15 py-1.5"
            >
              <span aria-hidden className="w-7 shrink-0 text-lg font-bold sv-muted">
                {chapterNumber(index)}
              </span>
              <span className="flex-1 text-[17px] font-medium leading-snug">{topic.title}</span>
              {!topic.answered && (
                <button
                  type="button"
                  aria-label={t('flow.topics.remove', { topic: topic.title })}
                  onClick={() => onChange(selected.filter((key) => key !== topic.key))}
                  className="-mr-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full sv-muted transition-colors hover:bg-primary-content/10 focus-visible:outline-2 focus-visible:outline-primary-content"
                >
                  <XIcon className="size-[18px]" />
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

// Mobil: det valgte på én linje over knappen, så man kan se det, mens man scroller.
export function BookSummaryBar({ topics, selected, min, max }: SummaryProps) {
  const { t } = useI18n();
  const titles = selected.flatMap((key) => topics.find((topic) => topic.key === key)?.title ?? []);

  return (
    <div className="flex flex-col gap-0.5 lg:hidden">
      <p role="status" className="text-[15px] font-bold">
        {t('flow.topics.book')} · {t('topics.count', { count: selected.length, min, max })}
      </p>
      {titles.length > 0 && <p className="truncate text-[15px] sv-muted">{titles.join(' · ')}</p>}
    </div>
  );
}
