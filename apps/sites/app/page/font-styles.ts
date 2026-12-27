import { fontStylesheet, preloadFont } from '@marea/blocks/fonts';
import type { Site } from '@marea/schema';
import manifest from 'virtual:font-styles';
import { escapeHtml, stylesheet } from './html.ts';

export type FontFiles = ReadonlyMap<string, string>;

export const parseFontFiles = (raw: string): FontFiles =>
  new Map(
    raw.split(';').flatMap((entry) => {
      const separator = entry.lastIndexOf('=');
      const family = entry.slice(0, separator);
      const file = entry.slice(separator + 1);
      return separator > 0 && file.endsWith('.css') ? [[family, `/${file}`] as const] : [];
    }),
  );

const BUILT_FONTS = parseFontFiles(manifest);

const preloadLink = (href: string) =>
  `<link rel="preload" href="${escapeHtml(href)}" as="font" type="font/woff2" crossorigin>`;

export function fontLinks({ theme }: Site, files: FontFiles = BUILT_FONTS) {
  const families = [...new Set([theme.fontHeading, theme.fontBody])];
  const preload = preloadFont(theme);
  const hint = preload ? preloadLink(preload) : '';
  const sheets =
    files.size === 0
      ? `<style>${fontStylesheet(families)}</style>`
      : families
          .flatMap((family) => files.get(family) ?? [])
          .map(stylesheet)
          .join('');
  return `${hint}${sheets}`;
}
