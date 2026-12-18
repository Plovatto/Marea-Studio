import { createContext, useContext } from 'react';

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

interface SectionMarks {
  tabbable: boolean;
  picked: PickedMark | null;
  hintId: string | undefined;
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
