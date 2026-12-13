import type { Locale } from '@marea/i18n';
import { useRouteLoaderData } from 'react-router';

export function useLocale(): Locale {
  return useRouteLoaderData<{ locale: Locale }>('root')?.locale ?? 'en';
}
