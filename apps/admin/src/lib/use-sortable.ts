import { useState, type DragEvent } from 'react';

/** Props til ét kort, der kan trækkes. Spredes på kortets yderste element. */
export interface SortableProps {
  draggable: boolean;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  className: string;
}

/**
 * Træk og slip i et bibliotek, med HTML's eget træk som i kalenderen. Slip et
 * kort på et andet, så tager det dets plads. `ids` er hele biblioteket i den
 * viste rækkefølge, også det et filter skjuler, så skjulte kort ikke flytter.
 */
export function useSortable(ids: string[], onMove: (ids: string[]) => void) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const reset = () => {
    setDragging(null);
    setOver(null);
  };
  return (id: string): SortableProps => ({
    draggable: true,
    onDragStart: (event) => {
      event.dataTransfer.effectAllowed = 'move';
      setDragging(id);
    },
    onDragEnd: reset,
    onDragOver: (event) => {
      if (!dragging || dragging === id) return;
      event.preventDefault();
      setOver(id);
    },
    onDragLeave: () => setOver((current) => (current === id ? null : current)),
    onDrop: (event) => {
      event.preventDefault();
      if (dragging && dragging !== id) onMove(moved(ids, dragging, id));
      reset();
    },
    className: `cursor-grab rounded-box transition-opacity ${dragging === id ? 'opacity-40' : ''} ${over === id ? 'ring-2 ring-primary' : ''}`,
  });
}

// Fremad lægges kortet efter målet, bagud før det, så det altid lander dér, man slap.
function moved(ids: string[], from: string, to: string): string[] {
  const rest = ids.filter((id) => id !== from);
  const at = rest.indexOf(to) + (ids.indexOf(from) < ids.indexOf(to) ? 1 : 0);
  rest.splice(at, 0, from);
  return rest;
}
