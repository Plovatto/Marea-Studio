import { describe, expect, it } from 'vitest';
import {
  FONTS,
  FONTS_WITHOUT_LATIN_EXT,
  fontsMissingGlyphs,
  needsLatinExt,
  type Site,
} from '../src/index.ts';

const siteWith = (enabled: Site['i18n']['enabled'], fontHeading: string, fontBody: string) =>
  ({ i18n: { enabled }, theme: { fontHeading, fontBody } }) as Site;

describe('font glyphs', () => {
  it('requires latin-ext only for Polish and Turkish sites', () => {
    expect(needsLatinExt({ enabled: ['pl'] })).toBe(true);
    expect(needsLatinExt({ enabled: ['en', 'tr'] })).toBe(true);
    expect(needsLatinExt({ enabled: ['pt-BR', 'fr', 'de', 'ja'] })).toBe(false);
  });

  it('names each font that cannot write the site language', () => {
    expect(fontsMissingGlyphs(siteWith(['pl'], 'Prata', 'Inter'))).toEqual(['fontHeading']);
    expect(fontsMissingGlyphs(siteWith(['tr'], 'Satisfy', 'Orbitron'))).toEqual([
      'fontHeading',
      'fontBody',
    ]);
    expect(fontsMissingGlyphs(siteWith(['pl'], 'Inter', 'Lora'))).toEqual([]);
    expect(fontsMissingGlyphs(siteWith(['en'], 'Prata', 'Prata'))).toEqual([]);
  });

  it('lists only fonts of the schema', () => {
    for (const font of FONTS_WITHOUT_LATIN_EXT) expect(FONTS).toContain(font);
  });
});
