import { useEffect, useState } from 'react';
import {
  CLOSED_KEY,
  clampWidth,
  parseClosed,
  parseWidth,
  readStored,
  writeStored,
  type PanelRange,
} from './layout-prefs.ts';
import { parseUiTheme, uiThemeCookie, type UiTheme } from '../../lib/ui-theme.ts';

export function usePanelWidth(range: PanelRange) {
  const [width, setWidthState] = useState(range.fallback);

  useEffect(() => {
    setWidthState(parseWidth(readStored(range.key), range));
  }, [range]);

  const setWidth = (value: number) => {
    const next = clampWidth(value, range);
    setWidthState(next);
    writeStored(range.key, String(next));
  };

  return {
    width,
    setWidth,
    reset: () => {
      setWidth(range.fallback);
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

const systemTheme = (): UiTheme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function useUiTheme() {
  const [theme, setThemeState] = useState<UiTheme>('light');

  useEffect(() => {
    setThemeState(parseUiTheme(document.documentElement.dataset.theme) ?? systemTheme());
  }, []);

  return {
    theme,
    toggle: () => {
      const next: UiTheme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      document.cookie = uiThemeCookie(next);
      setThemeState(next);
    },
  };
}
