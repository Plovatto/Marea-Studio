import { contrast } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import theme from '../../../../packages/ui/src/theme.css?raw';

const GRAPHIC_CONTRAST = 3;

const block = (selector: string) => {
  const start = theme.indexOf(`${selector} {`);
  return theme.slice(start, theme.indexOf('}', start));
};

const token = (selector: string, name: string) =>
  new RegExp(`--marea-${name}: (#[0-9a-f]{6});`, 'u').exec(block(selector))?.[1] ?? '';

describe.each([
  ['light', ':root'],
  ['dark', ":root[data-theme='dark']"],
])('the chart colours in the %s theme', (_name, selector) => {
  const [background, bars, line] = ['s3', 'actx', 'ink'].map((name) => token(selector, name));

  it('reads the three tokens', () => {
    expect([background, bars, line].every((color) => /^#[0-9a-f]{6}$/u.test(color ?? ''))).toBe(
      true,
    );
  });

  it('draws the bars and the line against the chart background with at least 3 to 1', () => {
    expect(contrast(bars ?? '', background ?? '')).toBeGreaterThanOrEqual(GRAPHIC_CONTRAST);
    expect(contrast(line ?? '', background ?? '')).toBeGreaterThanOrEqual(GRAPHIC_CONTRAST);
  });
});
