import { vi } from 'vitest';

const provided = new Set<string>();

export const providedSiteLocales = provided;

export const loadSiteLocaleMessages = vi.fn<(locale: string) => Promise<void>>();

export const withUnprovidedSiteMessages = <T extends object>(original: T): T => ({
  ...original,
  hasSiteMessages: (locale: string) => provided.has(locale),
  provideSiteMessages: (locale: string) => {
    provided.add(locale);
  },
});
