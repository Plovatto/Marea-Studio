import { contrast, gradientStops, TEXT_CONTRAST } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { legibleLook } from '../src/tools/legible.ts';
import { applied, fixtureSite } from './tools-fixture.ts';

const COLORS = ['#000000', '#FFFFFF', '#FF2E93', '#FFF3A0', '#767676', '#0E6E78', '#7A1FA2'];
const PAIRS = COLORS.flatMap((first) => COLORS.map((second) => [first, second] as const));

describe('contrast guard of own styles', () => {
  it.each(PAIRS)('makes %s readable on a flat %s', (text, fill) => {
    const look = legibleLook({ name: 'x', text, fill });

    expect(look.fill).toBe(fill);
    expect(contrast(look.text ?? '', fill)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    if (contrast(text, fill) >= TEXT_CONTRAST) expect(look.text).toBe(text);
  });

  it.each(PAIRS)('makes some text readable along a gradient from %s to %s', (from, to) => {
    for (const text of COLORS) {
      const look = legibleLook({ name: 'x', text, gradient: { from, to, angle: 135 } });
      const stops = gradientStops(from, look.gradient?.to ?? '');

      expect(look.gradient?.from).toBe(from);
      for (const stop of stops) {
        expect(contrast(look.text ?? '', stop)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      }
    }
  });

  it('leaves the choice to the page when there is no text color or no ground', () => {
    const plain = { name: 'x', fill: '#FFF3A0' };
    const outline = { name: 'x', text: '#0E6E78' };

    expect(legibleLook(plain)).toBe(plain);
    expect(legibleLook(outline)).toBe(outline);
  });

  it('is applied when the style is created', () => {
    const next = applied(fixtureSite(), 'create_custom_style', {
      kind: 'buttons',
      style: { name: 'Claro', fill: '#FFF3A0', text: '#FFFFFF' },
    });
    const [created] = next.customStyles.buttons;

    expect(contrast(created?.text ?? '', '#FFF3A0')).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });
});
