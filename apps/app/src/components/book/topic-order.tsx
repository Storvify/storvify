import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';

/**
 * Rammen om en liste, hvis rækker kan trækkes på plads med `useSortable`
 * (rækkens id er emnets nøgle). Man tager fat i hele rækken. Kun lodret, og
 * på touch venter den et øjeblik, så man stadig kan scrolle forbi listen
 * (derfor mus og touch hver for sig, ikke pointer). Med tastaturet tager man
 * fat i håndtaget med mellemrum, flytter med pilene og slipper med mellemrum;
 * skærmlæseren får det at vide på brugerens sprog. `titles` giver emnernes
 * navne til det.
 */
export function SortableKeys({
  keys,
  titles,
  onChange,
  children,
}: {
  keys: string[];
  titles: Record<string, string>;
  onChange: (keys: string[]) => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const place = (id: string | number, over?: string | number) => ({
    topic: titles[String(id)] ?? '',
    place: keys.indexOf(String(over ?? id)) + 1,
    total: keys.length,
  });
  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onChange(arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id))));
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: t('flow.topics.dragHelp') },
        announcements: {
          onDragStart: ({ active }) => t('flow.topics.dragStart', place(active.id)),
          onDragOver: ({ active, over }) =>
            over ? t('flow.topics.dragOver', place(active.id, over.id)) : undefined,
          onDragEnd: ({ active, over }) =>
            t('flow.topics.dragEnd', place(active.id, over?.id ?? active.id)),
          onDragCancel: ({ active }) => t('flow.topics.dragCancel', place(active.id)),
        },
      }}
    >
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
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
