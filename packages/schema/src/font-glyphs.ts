import type { Site } from './site.ts';

export const LATIN_EXT_LANGUAGES: readonly string[] = ['pl', 'tr'];

export const FONTS_WITHOUT_LATIN_EXT: readonly string[] = [
  'Prata',
  'Orbitron',
  'Satisfy',
  'Permanent Marker',
  'Homemade Apple',
];

export const THEME_FONT_KEYS = ['fontHeading', 'fontBody'] as const;

export type ThemeFontKey = (typeof THEME_FONT_KEYS)[number];

export const needsLatinExt = ({ enabled }: Pick<Site['i18n'], 'enabled'>) =>
  enabled.some((language) => LATIN_EXT_LANGUAGES.includes(language));

export const fontsMissingGlyphs = ({ theme, i18n }: Pick<Site, 'theme' | 'i18n'>) =>
  needsLatinExt(i18n)
    ? THEME_FONT_KEYS.filter((key) => FONTS_WITHOUT_LATIN_EXT.includes(theme[key]))
    : [];
