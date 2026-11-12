import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { BookTopics } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { ChevronDownIcon, ChevronUpIcon, GripIcon } from '../icons';

type Topic = BookTopics['topics'][number];

// Emnerne i bogens rækkefølge, som brugeren lægger dem. Interviewet spørger i
// den rækkefølge, og bogens kapitler følger den. Man trækker i håndtaget, eller
// bruger pilene, som også virker med tastatur og skærmlæser.
export function TopicOrder({
  topics,
  order,
  onChange,
}: {
  topics: Topic[];
  order: string[];
  onChange: (order: string[]) => void;
}) {
  // Touch venter et øjeblik, så man stadig kan scrolle forbi listen.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );
  const items = order.flatMap((key) => topics.find((topic) => topic.key === key) ?? []);

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length) return;
    onChange(arrayMove(order, from, to));
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    move(order.indexOf(String(active.id)), order.indexOf(String(over.id)));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={order} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col gap-2.5">
          {items.map((topic, index) => (
            <TopicRow
              key={topic.key}
              topic={topic}
              index={index}
              last={index === items.length - 1}
              onMove={(to) => move(index, to)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function TopicRow({
  topic,
  index,
  last,
  onMove,
}: {
  topic: Topic;
  index: number;
  last: boolean;
  onMove: (to: number) => void;
}) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: topic.key });
  const arrow =
    'flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-base-300 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent';

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative flex items-center gap-2 rounded-2xl border border-base-300 bg-base-200 py-2 pr-2 pl-1 ${isDragging ? 'z-10 shadow-lg' : ''}`}
    >
      {/* Håndtaget er kun til at trække. Pilene er vejen for tastatur og skærmlæser. */}
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        tabIndex={-1}
        aria-hidden
        className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-full sv-muted active:cursor-grabbing"
      >
        <GripIcon className="size-5" />
      </button>
      <span aria-hidden className="w-7 shrink-0 text-lg font-bold sv-muted">
        {String(index + 1).padStart(2, '0')}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-1">
        <span className="text-[17px] font-bold leading-snug">{topic.title}</span>
        <span className="truncate text-[15px] sv-muted">{topic.question}</span>
      </span>
      <span className="flex shrink-0">
        <button
          type="button"
          onClick={() => onMove(index - 1)}
          disabled={index === 0}
          aria-label={t('flow.topics.moveUp', { topic: topic.title })}
          className={arrow}
        >
          <ChevronUpIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => onMove(index + 1)}
          disabled={last}
          aria-label={t('flow.topics.moveDown', { topic: topic.title })}
          className={arrow}
        >
          <ChevronDownIcon className="size-5" />
        </button>
      </span>
    </li>
  );
}

/**
 * Nøglerne i den rækkefølge, de står i `order`. Nøgler, der ikke er med i
 * `order` (fx et emne, der lige er valgt til), kommer bagerst.
 */
export function inBookOrder(keys: readonly string[], order: readonly string[]): string[] {
  const placed = order.filter((key) => keys.includes(key));
  return [...placed, ...keys.filter((key) => !placed.includes(key))];
}
