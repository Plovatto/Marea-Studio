import { decorationSchema, type Decoration } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { cta, hero, html, rule, sectionMarkup } from './fixtures.ts';

const decoration = (overrides: Partial<Decoration> = {}): Decoration =>
  decorationSchema.parse({
    id: 'deco000001',
    anchor: 'corner-tl',
    size: 30,
    rotation: -15,
    opacity: 60,
    art: {
      tag: 'svg',
      attrs: { viewBox: '0 0 100 100', fill: 'none' },
      children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 40, fill: 'page' } }],
    },
    ...overrides,
  });

const withDecorations = (list: Decoration[]) => ({ ...hero, decorations: list });

describe('decorations in the page markup', () => {
  it('draws nothing and changes nothing for a section without decorations', () => {
    const markup = html([hero, cta]);
    expect(markup).not.toContain('mb-deco');
    expect(markup).not.toContain('data-decorated');
  });

  it('puts an anchored decoration inside its section, hidden from assistive tech', () => {
    const markup = html([withDecorations([decoration()]), cta]);
    const section = sectionMarkup(markup, hero.id);
    expect(section).toContain('data-decorated="true"');
    expect(section).toContain(
      'class="mb-deco" aria-hidden="true" data-anchor="corner-tl" style="--mb-deco-w:30%;--mb-deco-rot:-15deg;opacity:0.6"',
    );
    expect(section.indexOf('mb-deco')).toBeLessThan(section.indexOf('mb-inner'));
    expect(markup).not.toContain('<svg class="mb-deco');
  });

  it('renders no art as markup, so nothing is ever parsed from text', () => {
    const markup = html([withDecorations([decoration()]), cta]);
    expect(markup).not.toContain('<circle');
    expect(markup).not.toContain('viewBox="0 0 100 100"');
    expect(markup).not.toContain('dangerouslySetInnerHTML');
  });

  it.each([
    'corner-tl',
    'corner-tr',
    'corner-bl',
    'corner-br',
    'edge-top',
    'edge-right',
    'edge-bottom',
    'edge-left',
    'behind-title',
  ] as const)('gives the anchor %s a place in the stylesheet', (anchor) => {
    expect(html([withDecorations([decoration({ anchor, opacity: 40 })]), cta])).toContain(
      `data-anchor="${anchor}"`,
    );
    expect(rule(`.mb-deco[data-anchor='${anchor}']`)).not.toBe('');
  });

  it('draws a between decoration as two halves, one inside each neighbouring section', () => {
    const between = decoration({ anchor: 'between' });
    const markup = html([withDecorations([between]), cta]);
    const first = sectionMarkup(markup, hero.id);
    const second = sectionMarkup(markup, cta.id);
    expect(first).toContain('data-anchor="between" data-half="start"');
    expect(second).toContain('data-anchor="between" data-half="end"');
    expect(first).toContain('data-decorated="true"');
    expect(second).toContain('data-decorated="true"');
    expect(markup).not.toContain('mb-seam');
    expect(markup.match(/data-anchor="between"/g)).toHaveLength(2);
  });

  it('keeps the first half when no section follows and none for a hidden neighbour', () => {
    const between = decoration({ anchor: 'between' });
    const last = html([cta, withDecorations([between])]);
    expect(last.match(/data-half="start"/g)).toHaveLength(1);
    expect(last).not.toContain('data-half="end"');
    const hiddenNext = html([withDecorations([between]), { ...cta, hidden: true }]);
    expect(hiddenNext).not.toContain('data-half="end"');
  });

  it('skips the decorations of a hidden section', () => {
    const hidden = { ...withDecorations([decoration()]), hidden: true };
    expect(html([hidden, cta])).not.toContain('mb-deco');
  });

  it('draws every decoration of a section in order', () => {
    const list = [
      decoration(),
      decoration({ id: 'deco000002', anchor: 'corner-br' }),
      decoration({ id: 'deco000003', anchor: 'between' }),
    ];
    const markup = html([withDecorations(list), cta]);
    expect(markup.match(/class="mb-deco"/g)).toHaveLength(4);
    expect(markup.indexOf('corner-tl')).toBeLessThan(markup.indexOf('corner-br'));
  });
});

describe('decoration styles', () => {
  it('are click-through, not selectable and absolutely placed', () => {
    const base = rule('.mb-deco');
    expect(base).toContain('pointer-events: none');
    expect(base).toContain('user-select: none');
    expect(base).toContain('position: absolute');
    expect(rule('.mb-deco svg')).toContain('pointer-events: none');
  });

  it('paint above the section background and below its content', () => {
    expect(rule('.mb-section[data-decorated] > .mb-inner')).toContain('position: relative');
    expect(rule('.mb-deco')).not.toContain('z-index');
  });

  it('cut a between decoration in half at the edge of each section', () => {
    expect(rule(".mb-deco[data-anchor='between'][data-half='start']")).toContain('bottom: 0');
    expect(rule(".mb-deco[data-anchor='between'][data-half='end']")).toContain('top: 0');
    expect(rule('.mb-section')).toContain('overflow: hidden');
    expect(rule('.mb-deco')).not.toContain('z-index');
  });
});
