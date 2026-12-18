import { useRouteLoaderData } from 'react-router';
import type { UiTheme } from '../lib/ui-theme.ts';

export function useUiThemeChoice(): UiTheme | null {
  return useRouteLoaderData<{ theme: UiTheme | null }>('root')?.theme ?? null;
}
