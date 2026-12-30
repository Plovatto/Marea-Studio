import { decorationInks, drawDecoration, renderSite } from '@marea/blocks';
import { decorationSchema, type DecorationNode, type Site } from '@marea/schema';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SVG = 'http://www.w3.org/2000/svg';

const art: DecorationNode = {
  tag: 'svg',
  attrs: { viewBox: '0 0 100 100' },
  children: [
    {
      tag: 'defs',
      attrs: {},
      children: [
        {
          tag: 'linearGradient',
          attrs: { id: 'warm' },
          children: [
            { tag: 'stop', attrs: { offset: 0, 'stop-color': 'accent' } },
            { tag: 'stop', attrs: { offset: 1, 'stop-color': 'accent2' } },
          ],
        },
        {
          tag: 'clipPath',
          attrs: { id: 'round' },
          children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 45 } }],
        },
      ],
    },
    {
      tag: 'g',
      attrs: { 'clip-path': 'url(#round)', transform: 'rotate(10)' },
      children: [
        { tag: 'circle', attrs: { cx: 50, cy: 50, r: 40, fill: 'url(#warm)', stroke: 'page' } },
        { tag: 'path', attrs: { d: 'M0 0 L10 10', stroke: 'ink', 'stroke-width': 2 } },
      ],
    },
  ],
};

const theme = { accent: '#FF6EC7', accent2: '#8B5CF6', pageBg: '#101018' };
const inks = decorationInks(theme);

const drawn = (value: DecorationNode = art, scope = 'deco000001') => {
  const element = drawDecoration(value, scope, inks);
  if (!element) throw new Error('nothing drawn');
  return element;
};

describe('drawing a decoration', () => {
  it('builds svg elements in the svg namespace and hides them from assistive tech', () => {
    const root = drawn();
    expect(root.namespaceURI).toBe(SVG);
    expect(root.localName).toBe('svg');
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.getAttribute('focusable')).toBe('false');
    expect(root.getAttribute('viewBox')).toBe('0 0 100 100');
    for (const element of Array.from(root.querySelectorAll('*'))) {
      expect(element.namespaceURI).toBe(SVG);
    }
  });

  it('turns theme tokens into the theme colors', () => {
    const root = drawn();
    const stops = Array.from(root.querySelectorAll('stop')).map((stop) =>
      stop.getAttribute('stop-color'),
    );
    expect(stops).toEqual([theme.accent, theme.accent2]);
    expect(root.querySelector('circle[r="40"]')?.getAttribute('stroke')).toBe(theme.pageBg);
    expect(root.querySelector('path')?.getAttribute('stroke')).toBe(inks.ink);
    expect(root.getAttribute('fill')).toBe(inks.ink);
  });

  it('recolors when the theme changes', () => {
    const other = decorationInks({ accent: '#00FF00', accent2: '#0000FF', pageBg: '#FFFFFF' });
    const root = drawDecoration(art, 'deco000001', other);
    const stops = Array.from(root?.querySelectorAll('stop') ?? []).map((stop) =>
      stop.getAttribute('stop-color'),
    );
    expect(stops).toEqual(['#00FF00', '#0000FF']);
  });

  it('keeps the root paint when the art sets one', () => {
    const root = drawn({ ...art, attrs: { ...art.attrs, fill: 'none' } });
    expect(root.getAttribute('fill')).toBe('none');
  });

  it('scopes ids and references to the decoration, so two decorations never clash', () => {
    const first = drawn(art, 'deco000001');
    const second = drawn(art, 'deco000002');
    expect(first.querySelector('linearGradient')?.id).toBe('mb-deco-deco000001-warm');
    expect(second.querySelector('linearGradient')?.id).toBe('mb-deco-deco000002-warm');
    expect(first.querySelector('circle[r="40"]')?.getAttribute('fill')).toBe(
      'url(#mb-deco-deco000001-warm)',
    );
    expect(first.querySelector('g')?.getAttribute('clip-path')).toBe(
      'url(#mb-deco-deco000001-round)',
    );
  });

  it('never goes through innerHTML, outerHTML or insertAdjacentHTML', () => {
    const inner = vi.spyOn(Element.prototype, 'innerHTML', 'set');
    const outer = vi.spyOn(Element.prototype, 'outerHTML', 'set');
    const adjacent = vi.spyOn(Element.prototype, 'insertAdjacentHTML');
    const parse = vi.spyOn(DOMParser.prototype, 'parseFromString');
    drawn();
    expect(inner).not.toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
    expect(adjacent).not.toHaveBeenCalled();
    expect(parse).not.toHaveBeenCalled();
  });

  it('draws only the allowed elements and attributes even if the data skipped the schema', () => {
    const hostile = {
      tag: 'svg',
      attrs: { viewBox: '0 0 10 10', onload: 'alert(1)', style: 'x', href: 'https://evil.example' },
      children: [
        { tag: 'script', attrs: {}, children: [] },
        { tag: 'foreignObject', attrs: {} },
        { tag: 'image', attrs: { href: 'https://evil.example/a.png' } },
        { tag: 'use', attrs: { href: '#a' } },
        { tag: 'animate', attrs: { attributeName: 'href' } },
        { tag: 'svg', attrs: { viewBox: '0 0 1 1' } },
        {
          tag: 'circle',
          attrs: {
            r: 5,
            onclick: 'alert(1)',
            fill: 'url(https://evil.example/x#a)',
            stroke: '#FF0000',
            cx: Number.NaN,
          },
          children: [{ tag: 'script', attrs: {} }],
        },
        { tag: 'path', attrs: { d: 'M0 0 L1 1; alert(1)' } },
      ],
    } as unknown as DecorationNode;
    const root = drawn(hostile);
    expect(Array.from(root.querySelectorAll('*')).map((element) => element.localName)).toEqual([
      'circle',
      'path',
    ]);
    const attributes = [root, ...Array.from(root.querySelectorAll('*'))].flatMap((element) =>
      element.getAttributeNames(),
    );
    expect(attributes.toSorted((a, b) => a.localeCompare(b))).toEqual([
      'aria-hidden',
      'fill',
      'focusable',
      'r',
      'viewBox',
    ]);
  });

  it('refuses a root that is not an svg', () => {
    expect(drawDecoration({ tag: 'g', attrs: {} }, 'deco000001', inks)).toBeUndefined();
    expect(
      drawDecoration({ tag: 'script', attrs: {} } as unknown as DecorationNode, 'x', inks),
    ).toBeUndefined();
  });
});

const entry = (overrides: Record<string, unknown> = {}) =>
  decorationSchema.parse({
    id: 'deco000001',
    anchor: 'corner-tl',
    size: 30,
    rotation: 0,
    opacity: 70,
    art,
    ...overrides,
  });

function withDecorations(list: ReturnType<typeof entry>[], theme?: Partial<Site['theme']>) {
  const base = defaultSite('Loja', 'pt-BR');
  const [first, ...rest] = base.sections;
  if (!first) throw new Error('fixture');
  return {
    ...base,
    theme: { ...base.theme, ...theme },
    sections: [{ ...first, decorations: list }, ...rest],
  } as Site;
}

describe('decorations in the rendered page', () => {
  it('draws the svg once, click-through and hidden, inside the section', () => {
    const { container } = render(renderSite(withDecorations([entry()]), 'pt-BR'));
    const hosts = container.querySelectorAll('.mb-deco');
    expect(hosts).toHaveLength(1);
    const host = hosts[0];
    expect(host?.getAttribute('aria-hidden')).toBe('true');
    expect(host?.querySelectorAll('svg')).toHaveLength(1);
    expect(host?.closest('section')?.getAttribute('data-decorated')).toBe('true');
    expect(container.querySelector('script')).toBeNull();
  });

  it('draws a between decoration as two halves with their own ids', () => {
    const { container } = render(
      renderSite(withDecorations([entry({ anchor: 'between' })]), 'pt-BR'),
    );
    const sections = Array.from(container.querySelectorAll('section'));
    const start = sections[0]?.querySelector('.mb-deco[data-half="start"] svg');
    const end = sections[1]?.querySelector('.mb-deco[data-half="end"] svg');
    expect(start).not.toBeNull();
    expect(end).not.toBeNull();
    expect(container.querySelector('.mb-seam')).toBeNull();
    const ids = Array.from(container.querySelectorAll('.mb-deco [id]')).map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('mb-deco-'))).toBe(true);
  });

  it('recolors on a theme change without drawing twice', () => {
    const before = withDecorations([entry()]);
    const { container, rerender } = render(renderSite(before, 'pt-BR'));
    const stop = () => container.querySelector('.mb-deco stop')?.getAttribute('stop-color');
    expect(stop()).toBe(before.theme.accent);
    act(() => {
      rerender(renderSite(withDecorations([entry()], { accent: '#00AA55' }), 'pt-BR'));
    });
    expect(stop()).toBe('#00AA55');
    expect(container.querySelectorAll('.mb-deco svg')).toHaveLength(1);
  });

  it('leaves a page without decorations exactly as before', () => {
    const { container } = render(renderSite(defaultSite('Loja', 'pt-BR'), 'pt-BR'));
    expect(container.querySelector('.mb-deco')).toBeNull();
    expect(container.querySelector('.mb-seam')).toBeNull();
    expect(container.querySelector('[data-decorated]')).toBeNull();
  });
});
