import { useEffect, useState } from 'react';
import {
  CLOSED_KEY,
  DEFAULT_GROUPS,
  GROUPS_KEY,
  clampWidth,
  parseClosed,
  parseGroups,
  parseWidth,
  readStored,
  writeStored,
  type AppearanceGroup,
  type PanelRange,
} from './layout-prefs.ts';

export function usePanelWidth(range: PanelRange) {
  const [width, setWidthState] = useState(range.fallback);

  useEffect(() => {
    setWidthState(parseWidth(readStored(range.key), range));
  }, [range]);

  const setWidth = (value: number, final: boolean) => {
    const next = clampWidth(value, range);
    setWidthState(next);
    if (final) writeStored(range.key, String(next));
  };

  return {
    width,
    setWidth,
    reset: () => {
      setWidth(range.fallback, true);
    },
  };
}

export function usePanelOpen() {
  const [open, setOpenState] = useState(true);

  useEffect(() => {
    setOpenState(!parseClosed(readStored(CLOSED_KEY)));
  }, []);

  return {
    open,
    setOpen: (value: boolean) => {
      setOpenState(value);
      writeStored(CLOSED_KEY, String(!value));
    },
  };
}

export function useOpenGroups() {
  const [groups, setGroups] = useState(DEFAULT_GROUPS);

  useEffect(() => {
    setGroups(parseGroups(readStored(GROUPS_KEY)));
  }, []);

  return {
    groups,
    toggle: (group: AppearanceGroup) => {
      const next = { ...groups, [group]: !groups[group] };
      setGroups(next);
      writeStored(GROUPS_KEY, JSON.stringify(next));
    },
  };
}
