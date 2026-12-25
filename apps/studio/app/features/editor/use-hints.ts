import { useCallback, useEffect, useState } from 'react';
import { readStored, writeStored } from './layout-prefs.ts';

export const HINTS_KEY = 'marea.editor.phoneHints';

const SEEN = 'seen';

export function useHints(compact: boolean) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (compact && readStored(HINTS_KEY) !== SEEN) setOpen(true);
  }, [compact]);

  const show = useCallback(() => {
    setOpen(true);
  }, []);

  const dismiss = useCallback(() => {
    writeStored(HINTS_KEY, SEEN);
    setOpen(false);
  }, []);

  return { open, show, dismiss };
}

export type Hints = ReturnType<typeof useHints>;
