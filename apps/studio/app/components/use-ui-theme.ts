import { useEffect, useState } from 'react';
import { useRouteLoaderData } from 'react-router';
import { uiThemeCookie, type UiTheme } from '../lib/ui-theme.ts';

export function useUiThemeChoice(): UiTheme | null {
  return useRouteLoaderData<{ theme: UiTheme | null }>('root')?.theme ?? null;
}

const systemTheme = (): UiTheme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

export function useUiTheme(initial: UiTheme | null) {
  const [theme, setThemeState] = useState<UiTheme>(initial ?? 'light');
  const [followsSystem, setFollowsSystem] = useState(initial === null);

  useEffect(() => {
    if (initial === null) setThemeState(systemTheme());
  }, [initial]);

  return {
    theme,
    followsSystem,
    toggle: () => {
      const next: UiTheme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      document.cookie = uiThemeCookie(next);
      setThemeState(next);
      setFollowsSystem(false);
    },
  };
}
