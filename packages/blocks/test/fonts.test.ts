import { FONTS, FONTS_WITHOUT_LATIN_EXT } from '@marea/schema';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fontStylesheet, preloadFont, themeFontStylesheet } from '../src/fonts.ts';

const families = (css: string) => [
  ...new Set([...css.matchAll(/font-family:'([^']+)'/g)].map((match) => match[1])),
];

describe('hosted fonts', () => {
  it('hosts a latin file for every font of the schema', () => {
    for (const font of FONTS) {
      expect(preloadFont({ fontBody: font }), font).toMatch(/-latin-.*\.woff2/);
      expect(fontStylesheet([font]), font).not.toContain('fonts.g');
    }
  });

  it('declares latin-ext exactly for the fonts that have it', () => {
    const without = FONTS.filter((font) => !fontStylesheet([font]).includes('U+0100-02BA'));
    expect(without).toEqual(expect.arrayContaining([...FONTS_WITHOUT_LATIN_EXT]));
    expect(without).toHaveLength(FONTS_WITHOUT_LATIN_EXT.length);
  });

  it('puts only the two chosen fonts in a published page', () => {
    const css = themeFontStylesheet({ fontHeading: 'Lora', fontBody: 'Caveat' });
    expect(families(css)).toEqual(['Lora', 'Caveat']);
    expect(css).not.toMatch(/inter|poppins/i);
  });

  it('declares a repeated choice once', () => {
    const once = themeFontStylesheet({ fontHeading: 'Lora', fontBody: 'Lora' });
    expect(once).toBe(fontStylesheet(['Lora']));
  });

  it('preloads the regular latin file of the body font only', () => {
    expect(preloadFont({ fontBody: 'Poppins' })).toMatch(/poppins-latin-400.*\.woff2/);
  });

  it('skips a font we do not host', () => {
    expect(themeFontStylesheet({ fontHeading: 'Comic', fontBody: 'Comic' })).toBe('');
    expect(preloadFont({ fontBody: 'Comic' })).toBeUndefined();
  });

  it('records the license of every font', () => {
    const licenses = readFileSync(new URL('../FONT_LICENSES.md', import.meta.url), 'utf8');
    for (const font of FONTS) {
      expect(licenses, font).toMatch(
        new RegExp(`\\| ${font} \\|.*\\| (OFL-1\\.1|Apache-2\\.0) \\|`),
      );
    }
    expect(licenses).toContain('## Apache-2.0');
    expect(licenses).toContain('## OFL-1.1');
  });
});
