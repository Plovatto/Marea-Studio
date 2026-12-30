import type { Offset } from '@marea/schema';
import { useRef, type KeyboardEvent } from 'react';
import { keyOffset } from './part-move.ts';

type NudgeEvent = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey' | 'repeat' | 'preventDefault'
>;

interface HeldNudgeOptions<Placed> {
  endEdit: () => void;
  report: (placed: Placed) => void;
}

export function useHeldNudge<Placed>({ endEdit, report }: HeldNudgeOptions<Placed>) {
  const held = useRef<Placed | null>(null);

  const release = () => {
    const placed = held.current;
    if (!placed) return;
    held.current = null;
    endEdit();
    report(placed);
  };

  const press = (event: NudgeEvent, from: Offset, place: (next: Offset) => Placed | undefined) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return false;
    const next = keyOffset(from, event.key, event.shiftKey);
    if (!next) return false;
    event.preventDefault();
    if (!event.repeat) endEdit();
    held.current = place(next) ?? held.current;
    return true;
  };

  return { press, release };
}
