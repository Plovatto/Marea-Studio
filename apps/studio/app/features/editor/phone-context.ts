import { createContext, useContext, type RefObject } from 'react';
import type { Change } from './part-place.ts';

export type MoveKind = 'item' | 'part' | 'free';

export type Nudge = (dx: number, dy: number) => void;

export interface MoveMode {
  kind: MoveKind | null;
  start: (kind: MoveKind) => void;
  stop: (keep: boolean) => void;
  nudge: RefObject<Nudge | null>;
  wrapChange: (change: Change) => Change;
  guard: (action: () => void) => () => void;
}

export interface PhoneEditing {
  slot: HTMLElement | null;
  move: MoveMode;
}

export const PhoneContext = createContext<PhoneEditing | null>(null);

export function usePhoneEditing(compact: boolean) {
  const editing = useContext(PhoneContext);
  return { move: compact ? (editing?.move ?? null) : null, slot: editing?.slot ?? null };
}

export function gestureOf(
  move: MoveMode | null,
  change: Change,
  end: () => void,
  cancel: () => void,
) {
  if (!move) return { change, end, cancel };
  return { change: move.wrapChange(change), end: move.guard(end), cancel: move.guard(cancel) };
}
