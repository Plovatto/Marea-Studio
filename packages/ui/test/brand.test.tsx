import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MareaLogo } from '../src/index.ts';
import theme from '../src/theme.css?raw';
import { dark, light } from '../src/tokens.ts';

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

const declaration = (name: keyof typeof light) =>
  light[name] === dark[name]
    ? `--marea-${name}: ${light[name].toLowerCase()};`
    : `--marea-${name}: light-dark(${light[name].toLowerCase()}, ${dark[name].toLowerCase()});`;

describe('theme', () => {
  it('declares each token once, following the system unless the editor forces a theme', () => {
    for (const name of Object.keys(light) as (keyof typeof light)[]) {
      expect(theme).toContain(declaration(name));
    }
    expect(theme).toContain('@supports (color: light-dark(#000000, #ffffff))');
    for (const name of Object.keys(light) as (keyof typeof light)[]) {
      expect(theme).toContain(`  --marea-${name}: ${light[name].toLowerCase()};`);
    }
    expect(theme).toContain(":root[data-theme='light'] {\n  color-scheme: light;");
    expect(theme).toContain(":root[data-theme='dark'] {\n  color-scheme: dark;");
  });

  it.each([
    ['the dark theme forced by the editor', ":root[data-theme='dark'] {"],
    ['the dark system', '@media (prefers-color-scheme: dark) {'],
  ])('has plain dark values for %s that match light-dark()', (_name, opening) => {
    const block = theme.slice(theme.indexOf(opening)).split('\n}\n')[0] ?? '';
    const names = (Object.keys(light) as (keyof typeof light)[]).filter(
      (name) => light[name] !== dark[name],
    );

    expect(names.length).toBeGreaterThan(10);
    for (const name of names) {
      expect(block).toContain(`--marea-${name}: ${dark[name].toLowerCase()};`);
    }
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
    for (const background of [colors.cv, colors.panel, colors.surface, colors.s2, colors.s3]) {
      expect(contrast(colors.ink, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors['text-2'], background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.muted, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.actx, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.er, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(colors.actx, colors.acbg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['light', light],
    ['dark', dark],
  ])('keeps selected-state cues at 3:1 in the %s theme', (_name, colors) => {
    for (const background of [colors.cv, colors.panel, colors.surface]) {
      expect(contrast(colors.actx, background)).toBeGreaterThanOrEqual(3);
    }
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
