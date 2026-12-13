import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MareaLogo } from '../src/index.ts';
import theme from '../src/theme.css?raw';
import { dark, light, type ThemeColors } from '../src/tokens.ts';

afterEach(cleanup);

function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string) {
  const [high = 0, low = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

const declarations = (colors: ThemeColors) =>
  Object.entries(colors).map(([name, hex]) => `--marea-${name}: ${hex.toLowerCase()};`);

describe('theme', () => {
  const [lightCss = '', darkCss = ''] = theme.split('@media (prefers-color-scheme: dark)');

  it('declares the light tokens and switches to the dark ones with the system', () => {
    for (const line of declarations(light)) expect(lightCss).toContain(line);
    for (const line of declarations(dark)) expect(darkCss).toContain(line);
  });

  it.each([
    ['light', light],
    ['dark', dark],
  ])('keeps text readable in the %s theme', (_name, colors) => {
    for (const background of [colors.canvas, colors.surface]) {
      expect(contrast(colors.ink, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.muted, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(colors['on-action'], colors.action)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('MareaLogo', () => {
  it('is read as the product name', () => {
    const { container } = render(<MareaLogo />);
    expect(container.textContent).toBe('marea studio');
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps mask and clip ids unique when drawn twice', () => {
    const { container } = render(
      <>
        <MareaLogo />
        <MareaLogo />
      </>,
    );
    const ids = [...container.querySelectorAll('[id]')].map((node) => node.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    expect(screen.getAllByText('marea')).toHaveLength(2);
  });
});
