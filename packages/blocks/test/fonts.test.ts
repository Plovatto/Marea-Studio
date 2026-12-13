import { FONTS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { FONT_CHOICES, fontStylesheet, preloadFont, themeFontStylesheet } from '../src/index.ts';

const families = (css: string) => [
  ...new Set([...css.matchAll(/font-family:'([^']+)'/g)].map((match) => match[1])),
];

describe('hosted fonts', () => {
  it('offers twelve fonts of the schema list, including the defaults', () => {
    expect(FONT_CHOICES).toHaveLength(12);
    for (const font of FONT_CHOICES) expect(FONTS).toContain(font);
    expect(FONT_CHOICES).toEqual(expect.arrayContaining(['Space Grotesk', 'Inter']));
  });

  it('declares latin and latin-ext files from our own assets', () => {
    for (const font of FONT_CHOICES) {
      const css = fontStylesheet([font]);
      expect(css).toContain('latin-ext');
      expect(css).toContain('U+0100-02BA');
      expect(css).not.toContain('fonts.g');
    }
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

  it('preloads the latin file of the body font only', () => {
    expect(preloadFont({ fontBody: 'Poppins' })).toMatch(/poppins-latin-400.*\.woff2/);
  });

  it('skips a font we do not host', () => {
    expect(themeFontStylesheet({ fontHeading: 'Anton', fontBody: 'Anton' })).toBe('');
    expect(preloadFont({ fontBody: 'Anton' })).toBeUndefined();
  });
});
