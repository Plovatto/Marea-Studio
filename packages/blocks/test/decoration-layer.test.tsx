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
      attrs: { viewBox: '0 0 100 100' },
      children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 40, fill: 'accent' } }],
    },
    ...overrides,
  });

const withDecorations = (list: Decoration[]) => ({ ...hero, decorations: list });

describe('decorations in the page markup', () => {
  it('draws nothing and changes nothing for a section without decorations', () => {
    const markup = html([hero, cta]);
    expect(markup).not.toContain('mb-deco');
    expect(markup).not.toContain('mb-seam');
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

  it('draws a between decoration on the seam to the next section only', () => {
    const between = decoration({ anchor: 'between' });
    const markup = html([withDecorations([between]), cta]);
    expect(markup).toContain('<div class="mb-seam" aria-hidden="true">');
    expect(markup.indexOf('mb-seam')).toBeGreaterThan(markup.indexOf('</section>'));
    expect(sectionMarkup(markup, hero.id)).not.toContain('mb-deco');
    expect(sectionMarkup(markup, hero.id)).not.toContain('data-decorated');
    const last = html([cta, withDecorations([between])]);
    expect(last).not.toContain('mb-seam');
    expect(last).not.toContain('mb-deco');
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
    expect(markup.match(/class="mb-deco"/g)).toHaveLength(3);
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

  it('keep the seam above the neighbours without taking any room', () => {
    const seam = rule('.mb-seam');
    expect(seam).toContain('height: 0');
    expect(seam).toContain('overflow-x: clip');
    expect(seam).toContain('z-index: 3');
  });
});
