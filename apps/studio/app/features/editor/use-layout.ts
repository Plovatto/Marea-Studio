import { useEffect, useLayoutEffect, useState } from 'react';
import {
  KEYS,
  clampWidth,
  parseCollapsed,
  parseTheme,
  parseWidth,
  readStored,
  writeStored,
  type ThemeChoice,
} from './layout-prefs.ts';

export function usePanelLayout() {
  const [width, setWidthState] = useState(() => parseWidth(readStored(KEYS.width)));
  const [collapsed, setCollapsed] = useState(() => parseCollapsed(readStored(KEYS.collapsed)));

  useEffect(() => {
    writeStored(KEYS.width, String(width));
  }, [width]);

  useEffect(() => {
    writeStored(KEYS.collapsed, String(collapsed));
  }, [collapsed]);

  return {
    width,
    collapsed,
    setWidth: (value: number) => {
      setWidthState(clampWidth(value));
    },
    toggle: () => {
      setCollapsed((current) => !current);
    },
  };
}

export function useEditorTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(() => parseTheme(readStored(KEYS.theme)));

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    return () => {
      delete root.dataset.theme;
    };
  }, [theme]);

  useEffect(() => {
    writeStored(KEYS.theme, theme);
  }, [theme]);

  return { theme, setTheme };
}
