import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { BookTopics } from '@storvify/shared';
import type { DOMAttributes, ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../ui/spaced';
import { BookOpenIcon, CompassIcon, GripIcon, MicIcon, PencilIcon, XIcon } from '../icons';
import { SortableKeys } from './topic-order';

type Topic = BookTopics['topics'][number];

// Emnetrinnet i opsætningen viser emnerne som bogens indhold: ved "Hjælp mig
// på vej" de foreslåede emner som kapitler, ved "Jeg vælger selv" et kort med
// det valgte ved siden af kataloget (desktop) eller over knappen (mobil).
// Det valgte står i bogens rækkefølge; bagefter lægger brugeren emnerne i den
// rækkefølge, de vil fortælle dem (topic-order.tsx).

const chapterNumber = (index: number) => String(index + 1).padStart(2, '0');

export function BookContents({
  topics,
  order,
  onChange,
  onCustomize,
}: {
  topics: Topic[];
  order: string[];
  onChange: (order: string[]) => void;
  onCustomize: () => void;
}) {
  const { t } = useI18n();
  const items = order.flatMap((key) => topics.find((topic) => topic.key === key) ?? []);
  return (
    <div className="flex min-w-0 flex-col">
      <section
        aria-labelledby="bogens-indhold"
        className="rounded-box border border-base-300 bg-base-200 px-5 pt-5 pb-1.5 xl:px-10 xl:pt-9 xl:pb-4"
      >
        <h2 id="bogens-indhold" className="sv-eyebrow">
          {t('flow.topics.contents')}
        </h2>
        <SortableKeys keys={order} titles={titlesOf(topics)} onChange={onChange}>
          <ol className="mt-3 xl:mt-5">
            {items.map((topic, index) => (
              <ContentsRow key={topic.key} topic={topic} index={index} />
            ))}
          </ol>
        </SortableKeys>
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

function ContentsRow({ topic, index }: { topic: Topic; index: number }) {
  const { setNodeRef, style, isDragging, row, handle } = useSortableRow(topic);
  return (
    <li
      ref={setNodeRef}
      style={style}
      {...row}
      className={`relative grid cursor-grab select-none grid-cols-[36px_40px_minmax(0,1fr)] items-start gap-1 border-t border-base-300 bg-base-200 py-4 xl:grid-cols-[44px_64px_minmax(0,1fr)] xl:gap-2 xl:py-5 ${isDragging ? 'z-10 rounded-xl shadow-lg' : ''}`}
    >
      <DragHandle {...handle} className="hover:bg-base-300" />
      <span aria-hidden className="text-xl font-bold leading-snug sv-muted xl:text-2xl">
        {chapterNumber(index)}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-lg font-bold leading-snug xl:text-xl">{topic.title}</span>
        <span className="text-[15px] leading-normal sv-muted xl:text-base">{topic.question}</span>
      </span>
    </li>
  );
}

// Kun på desktop: hvad "Hjælp mig på vej" betyder i praksis.
export function HowItWorks() {
  const { t } = useI18n();
  return (
    <aside aria-labelledby="saadan" className="hidden flex-col gap-7 lg:sticky lg:top-[76px] lg:flex">
      <h2 id="saadan" className="sv-eyebrow">
        {t('flow.topics.how')}
      </h2>
      <HowItem icon={<MicIcon className="size-[22px]" />} name="voice" />
      <HowItem icon={<CompassIcon className="size-[22px]" />} name="order" />
      <HowItem icon={<PencilIcon className="size-5" />} name="edit" />
      <HowItem icon={<BookOpenIcon className="size-[22px]" />} name="book" />
    </aside>
  );
}

function HowItem({ icon, name }: { icon: ReactNode; name: 'voice' | 'order' | 'edit' | 'book' }) {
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

// "Din bog": ved siden af kataloget på desktop, under det på mobil. Emnerne
// trækkes på plads i håndtaget, og rækkefølgen er bogens. Et emne kan fjernes
// herfra, medmindre det har svar.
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
      className="sv-panel sv-panel-light flex flex-col rounded-box bg-primary p-6 text-primary-content lg:sticky lg:top-[76px] lg:p-8 lg:short:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="din-bog" className="sv-eyebrow">
          {t('flow.topics.book')}
        </h2>
        <p aria-hidden className="text-2xl font-bold leading-none">
          {selected.length}
          <span className="text-base font-medium sv-muted">/{max}</span>
        </p>
      </div>
      <TopicMeter count={selected.length} min={min} max={max} />
      {chosen.length === 0 ? (
        <p className="mt-5 text-base leading-relaxed sv-muted">{t('flow.topics.bookEmpty')}</p>
      ) : (
        <SortableKeys keys={selected} titles={titlesOf(topics)} onChange={onChange}>
          <ol className="mt-5">
            {chosen.map((topic, index) => (
              <SummaryRow
                key={topic.key}
                topic={topic}
                index={index}
                onRemove={() => onChange(selected.filter((key) => key !== topic.key))}
              />
            ))}
          </ol>
        </SortableKeys>
      )}
    </aside>
  );
}

// Hvor fuld bogen er: ét felt pr. emne, der kan vælges. Felterne op til
// minimum står lidt stærkere, og de valgte bliver grønne, når minimum er nået.
// Linjen under siger, hvad der mangler, og læses op, når den ændres.
function TopicMeter({ count, min, max }: { count: number; min: number; max: number }) {
  const { t } = useI18n();
  const ready = count >= min;
  const status =
    count < min
      ? t('topics.meter.needed', { count: min - count })
      : count < max
        ? (
          <Spaced>
            {t('topics.meter.ready')}
            {t('topics.meter.room', { count: max - count })}
          </Spaced>
        )
        : t('topics.meter.full');
  return (
    <div className="mt-4">
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i < count
                ? ready
                  ? 'bg-confirm'
                  : 'bg-primary-content'
                : i < min
                  ? 'bg-primary-content/30'
                  : 'bg-primary-content/12'
            }`}
          />
        ))}
      </div>
      <p role="status" className={`mt-2 text-sm font-medium ${ready ? 'text-confirm' : 'sv-muted'}`}>
        <span className="sr-only">{t('topics.count', { count, min, max })}. </span>
        {status}
      </p>
    </div>
  );
}

function SummaryRow({ topic, index, onRemove }: { topic: Topic; index: number; onRemove: () => void }) {
  const { t } = useI18n();
  const { setNodeRef, style, isDragging, row, handle } = useSortableRow(topic);
  return (
    <li
      ref={setNodeRef}
      style={style}
      {...row}
      className={`relative flex min-h-14 cursor-grab select-none items-center gap-2 border-t border-primary-content/15 bg-primary py-1.5 ${isDragging ? 'z-10 rounded-xl shadow-lg' : ''}`}
    >
      <DragHandle {...handle} className="hover:bg-primary-content/10 focus-visible:outline-primary-content" />
      <span aria-hidden className="w-7 shrink-0 text-base font-bold sv-muted">
        {chapterNumber(index)}
      </span>
      <span className="flex-1 text-[15px] font-medium leading-snug">{topic.title}</span>
      {!topic.answered && (
        <button
          type="button"
          aria-label={t('flow.topics.remove', { topic: topic.title })}
          onClick={onRemove}
          className="-mr-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full sv-muted transition-colors hover:bg-primary-content/10 focus-visible:outline-2 focus-visible:outline-primary-content"
        >
          <XIcon className="size-[18px]" />
        </button>
      )}
    </li>
  );
}

const titlesOf = (topics: Topic[]) => Object.fromEntries(topics.map((topic) => [topic.key, topic.title]));

// En række, der kan trækkes på plads. Med mus og finger tager man fat i hele
// rækken; håndtaget er en knap, så man også kan tage fat med tastaturet
// (SortableKeys). Tastaturet sidder kun på håndtaget, så Enter på
// fjern-knappen ikke tager fat i rækken.
function useSortableRow(topic: Topic) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: topic.key });
  return {
    setNodeRef,
    isDragging,
    style: { transform: CSS.Translate.toString(transform), transition },
    row: {
      onMouseDown: listeners?.onMouseDown,
      onTouchStart: listeners?.onTouchStart,
    } as DOMAttributes<HTMLElement>,
    handle: {
      ref: setActivatorNodeRef,
      label: t('flow.topics.drag', { topic: topic.title }),
      props: { ...attributes, onKeyDown: listeners?.onKeyDown },
    },
  };
}

function DragHandle({
  ref,
  label,
  props,
  className,
}: {
  ref: (element: HTMLElement | null) => void;
  label: string;
  props: object;
  className: string;
}) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      aria-label={label}
      className={`flex size-9 shrink-0 cursor-grab items-center justify-center rounded-full sv-muted focus-visible:outline-2 active:cursor-grabbing ${className}`}
    >
      <GripIcon className="size-[22px]" />
    </button>
  );
}

// Mobil: det valgte på én linje over knappen, så man kan se det, mens man scroller.
export function BookSummaryBar({ topics, selected, min, max }: SummaryProps) {
  const { t } = useI18n();
  const titles = selected.flatMap((key) => topics.find((topic) => topic.key === key)?.title ?? []);

  return (
    <div className="flex flex-col gap-0.5 lg:hidden">
      <p role="status" className="flex flex-wrap gap-x-2 text-[15px] font-bold">
        {t('flow.topics.book')}
        <span className="font-normal sv-muted">{t('topics.count', { count: selected.length, min, max })}</span>
      </p>
      {titles.length > 0 && <p className="truncate text-[15px] sv-muted">{titles.join(', ')}</p>}
    </div>
  );
}
