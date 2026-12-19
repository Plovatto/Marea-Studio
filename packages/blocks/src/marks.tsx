import { createContext, useContext } from 'react';
import type { Section } from './types.ts';

export interface Mark {
  field: string;
  item?: string | undefined;
  line?: number | undefined;
  part?: string | undefined;
  focusable?: boolean;
}

export interface PickedMark {
  field: string;
  item?: string | undefined;
  line?: number | undefined;
  editing: boolean;
}

export interface PickedFree {
  id: string;
  editing: boolean;
}

export interface FreeView {
  hintId: string;
  emptyImage: string;
  label: (element: Section['free'][number]) => string;
}

interface SectionMarks {
  tabbable: boolean;
  picked: PickedMark | null;
  hintId: string | undefined;
  free?: FreeView | undefined;
  freePicked?: PickedFree | null;
}

export const MarksContext = createContext<SectionMarks | null>(null);

function pickedState(picked: PickedMark | null, mark: Mark) {
  if (picked?.field !== mark.field || picked.item !== mark.item || picked.line !== mark.line) {
    return undefined;
  }
  return picked.editing ? 'editing' : 'true';
}

export function useBlockTabStop() {
  const marks = useContext(MarksContext);
  return !marks || marks.tabbable ? 0 : undefined;
}

export function useMarks(mark: Mark | undefined) {
  const marks = useContext(MarksContext);
  if (!marks || !mark) return undefined;
  return {
    'data-field': mark.field,
    'data-item': mark.item,
    'data-line': mark.line,
    'data-part': mark.part,
    'data-picked': pickedState(marks.picked, mark),
    tabIndex: marks.tabbable && mark.focusable !== false ? 0 : undefined,
    'aria-describedby': marks.tabbable ? marks.hintId : undefined,
  };
}
