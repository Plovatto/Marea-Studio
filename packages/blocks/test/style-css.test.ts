import { LIMITS, sectionSchema, TEXT_CONTRAST, worstContrast } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { mix, sectionPalette } from '../src/colors.ts';
import {
  compileSectionStyle,
  compileSiteStyles,
  isSafeRule,
  newStyleBudget,
  scopeOf,
} from '../src/style-css.ts';
import { inkOver, over, resolveGlass } from '../src/style-grounds.ts';
import { setStyleRules } from '../src/style-sheet.ts';
import { benefits, hero, html, site } from './fixtures.ts';

type Section = typeof hero;

const stops = [
  { color: '#112233', position: 10 },
  { color: '#445566', position: 90 },
];

const glass = { blur: 10, saturation: 150, tint: '#FFFFFF', opacity: 40, highlight: false };

const still = {
  background: [
    { type: 'linear', angle: 135, stops },
    { type: 'radial', shape: 'ellipse', x: 30, y: 70, stops },
    { type: 'conic', angle: 90, x: 20, y: 40, stops },
  ],
  glass,
  shadows: [{ x: 2, y: 6, blur: 20, spread: 1, color: 'rgba(0, 0, 0, 0.3)', inset: false }],
  border: { width: 2, style: 'dotted', color: '#EEEEEE' },
  radius: { topLeft: 20, topRight: 'pill', bottomRight: 4, bottomLeft: 48 },
  opacity: 90,
  filter: { blur: 1, brightness: 110, contrast: 100, saturate: 120, grayscale: 0 },
  transform: { rotate: -2, scale: 102, translateX: 4, translateY: -4 },
  blend: 'soft-light',
};

const everything = { ...still, animation: { preset: 'float', duration: 6000 } };

const styled = <T extends Section | typeof benefits>(section: T, style: unknown, extra = {}): T =>
  sectionSchema.parse({ ...section, ...extra, style }) as T;

const rulesOf = (section: Section | typeof benefits, theme = site.theme) =>
  compileSectionStyle(section, theme, newStyleBudget());

const SELECTOR = scopeOf;

const properties = (rules: string[]) =>
  new Set(
    rules.flatMap((rule) =>
      Array.from(rule.matchAll(/(?:^|[{;]\s*)(-{0,2}[a-z][a-z-]*):/g), (match) => match[1] ?? ''),
    ),
  );

const ALLOWED = new Set([
  'content',
  'position',
  'inset',
  'z-index',
  'pointer-events',
  'background-color',
  'background-image',
  'background-size',
  'backdrop-filter',
  '-webkit-backdrop-filter',
  'border',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
  'box-shadow',
  'opacity',
  'filter',
  'transform',
  'mix-blend-mode',
  'animation',
  'color',
  '--mb-fg',
  '--mb-muted',
  '--mb-accent-text',
]);

describe('compiled rules', () => {
  const rules = rulesOf(
    styled(benefits, {
      section: still,
      background: still,
      card: everything,
      button: still,
      title: still,
      image: still,
    }),
  );

  it('compile every target and stay under the section', () => {
    expect(rules.length).toBeGreaterThan(12);
    for (const rule of rules) expect(rule).toContain(SELECTOR(benefits.id));
  });

  it('use only the properties of the closed list', () => {
    const used = properties(rules);
    expect(used.size).toBeGreaterThan(15);
    for (const property of used) expect(ALLOWED.has(property), property).toBe(true);
  });

  it('never write url(), a fixed or sticky position, an escape or markup', () => {
    for (const rule of rules) {
      expect(rule).not.toMatch(/url\(|image-set|@import|expression|fixed|sticky|[\\<>']/i);
    }
  });

  it('write a z-index only on the background overlay and only inside the section', () => {
    const indexed = rules.filter((rule) => rule.includes('z-index'));
    expect(indexed).toHaveLength(1);
    expect(indexed[0]).toContain(`${SELECTOR(benefits.id)}::after`);
    expect(indexed[0]).toContain('z-index: 1;');
  });

  it('draw the overlay without catching a click', () => {
    const overlay = rules.find((rule) => rule.includes('::after {'));
    expect(overlay).toContain('pointer-events: none');
    expect(overlay).toContain('position: absolute');
  });

  it('stay out of the way of the section background set by the palette', () => {
    const own = rules.find((rule) => rule.startsWith(`${SELECTOR(benefits.id)} {`));
    expect(own).toContain('background-image: linear-gradient(135deg, #112233 10%, #445566 90%)');
    expect(own).toContain('!important');
  });

  it('are accepted by the safety check one by one', () => {
    expect(rules.every(isSafeRule)).toBe(true);
  });
});

describe('safety check', () => {
  it.each([
    'a { background: url(x) }',
    'a { background: URL( x ) }',
    'a { background: image-set(x) }',
    '@import "x";',
    'a { position: fixed }',
    'a { position:sticky }',
    'a { width: expression(1) }',
    'a { content: "\\41" }',
    'a { color: red } <style>',
    "a { content: 'x' }",
    'a { x: y } b > c { x: y }',
  ])('refuses %j', (rule) => {
    expect(isSafeRule(rule)).toBe(false);
  });

  it('takes a plain rule', () => {
    expect(isSafeRule('.a[id="b"] { opacity: 0.5; color: #FFFFFF }')).toBe(true);
  });
});

describe('glass and contrast', () => {
  const grounds = (
    rules: string[],
    section: Section | typeof benefits,
    theme: { pageBg: string; accent: string },
  ) => {
    const palette = sectionPalette(section.background, theme.pageBg, theme.accent);
    const shown = rules.find((rule) => rule.startsWith('@supports'));
    const mixed = /color-mix\(in srgb, (#[0-9A-F]{6}) (\d+)%, transparent\)/.exec(shown ?? '');
    const own = rules.find((rule) => rule.includes('--mb-fg'));
    const ink = /(?:^|\s)color: (#[0-9A-F]{6})/.exec(own ?? '')?.[1] ?? palette.fg;
    return { palette, tint: mixed?.[1] ?? '', opacity: Number(mixed?.[2]), ink };
  };

  const themes = [
    { pageBg: '#FFFFFF', accent: '#0E6E78' },
    { pageBg: '#0B0B10', accent: '#FFD25A' },
    { pageBg: '#777777', accent: '#FFFFFF' },
    { pageBg: '#FFF9B0', accent: '#000000' },
  ];
  const tints = ['#FFFFFF', '#000000', '#8B5CF6', '#F5C542'];
  const opacities = [15, 30, 60, 90];

  it.each(themes.flatMap((theme) => tints.map((tint) => [theme, tint] as const)))(
    'keeps 4.5 to 1 for the text over glass on %j with the tint %s at every opacity',
    (theme, tint) => {
      for (const opacity of opacities) {
        const section = styled(hero, { title: { glass: { ...glass, tint, opacity } } });
        const rules = compileSectionStyle(section, { ...site.theme, ...theme }, newStyleBudget());
        const seen = grounds(rules, section, theme);
        const base = seen.palette.stops.map((stop) => mix(stop, tint, seen.opacity / 100));
        expect(seen.opacity).toBeGreaterThanOrEqual(opacity);
        expect(seen.opacity).toBeLessThanOrEqual(90);
        expect(worstContrast(seen.ink, base), `${tint} ${String(opacity)}`).toBeGreaterThanOrEqual(
          TEXT_CONTRAST,
        );
      }
    },
  );

  it('raises the opacity, one step at a time, until the text reads', () => {
    const low = resolveGlass({ ...glass, tint: '#000000', opacity: 15 }, ['#9CA3AF'], '#FFFFFF');
    expect(low.opacity).toBeGreaterThan(15);
    expect(low.opacity).toBeLessThanOrEqual(90);
    expect(worstContrast('#FFFFFF', low.grounds)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    const before = resolveGlass(
      { ...glass, tint: '#000000', opacity: low.opacity - 5 },
      ['#9CA3AF'],
      '#FFFFFF',
    );
    expect(before.opacity).toBe(low.opacity);
  });

  it('stops at 90 and leaves the text color to move when the opacity cannot help', () => {
    const stuck = resolveGlass({ ...glass, tint: '#FFFFFF', opacity: 90 }, ['#202020'], '#F4F2EE');
    expect(stuck.opacity).toBe(90);
    expect(worstContrast('#F4F2EE', stuck.grounds)).toBeLessThan(TEXT_CONTRAST);
    const ink = inkOver({ fg: '#F4F2EE', muted: '#ABA9B5', accent: '#FFD25A' }, stuck.grounds);
    for (const value of [ink.fg, ink.muted, ink.accent]) {
      expect(worstContrast(value, stuck.grounds)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });

  it('moves the text color of the element when the glass makes the page text unreadable', () => {
    const dark = { ...site.theme, pageBg: '#0B0B10' };
    const rules = compileSectionStyle(
      styled(hero, { title: { glass: { ...glass, tint: '#FFFFFF', opacity: 90 } } }),
      dark,
      newStyleBudget(),
    );
    const base = rules.find((rule) => rule.includes('--mb-fg'));
    expect(base).toBeDefined();
    expect(base).toContain('--mb-muted');
    expect(base).toContain('--mb-accent-text');
  });

  it('counts the gradient of the section and its translucent layers as backgrounds under the text', () => {
    const spread = over(
      ['#FFFFFF'],
      [
        {
          type: 'linear',
          angle: 0,
          stops: [
            { color: '#000000', position: 0 },
            { color: 'rgba(0, 0, 0, 0.5)', position: 100 },
          ],
        },
      ],
    );
    expect(spread).toContain('#000000');
    expect(spread).toContain('#808080');
    expect(spread.length).toBeGreaterThan(4);
  });

  it('lets a section gradient that makes the page text unreadable move the text', () => {
    const section = styled(hero, {
      section: { background: [{ type: 'solid', color: '#FFFFFF' }] },
    });
    const dark = { ...site.theme, pageBg: '#0B0B10' };
    const rules = compileSectionStyle(section, dark, newStyleBudget());
    const own = rules.find((rule) => rule.startsWith(SELECTOR(hero.id)));
    const ink = /(?:^|\s)color: (#[0-9A-F]{6})/.exec(own ?? '')?.[1] ?? '';
    expect(worstContrast(ink, ['#FFFFFF'])).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(own).toContain('--mb-fg:');
    expect(own).toContain('!important');
  });
});

describe('transparency and motion preferences', () => {
  const rules = rulesOf(
    styled(hero, { title: { glass, animation: { preset: 'float', duration: 4000 } } }),
  );

  it('draws an opaque background first and the glass only where backdrop-filter exists', () => {
    expect(rules[0]).toMatch(/background-color: #[0-9A-F]{6}/);
    expect(rules[0]).not.toContain('backdrop-filter');
    const shown = rules.filter((rule) => rule.includes('backdrop-filter: blur'));
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatch(/^@supports \(\(?backdrop-filter/);
    expect(shown[0]).toContain('-webkit-backdrop-filter: blur(10px) saturate(150%)');
  });

  it('turns glass off and back to the solid color when transparency is reduced', () => {
    const reduced = rules.find((rule) =>
      rule.startsWith('@media (prefers-reduced-transparency: reduce)'),
    );
    expect(reduced).toContain('backdrop-filter: none');
    expect(reduced).toContain('-webkit-backdrop-filter: none');
    expect(reduced).toMatch(/background-color: #[0-9A-F]{6}/);
    expect(rules.indexOf(reduced ?? '')).toBeGreaterThan(
      rules.findIndex((rule) => rule.startsWith('@supports')),
    );
  });

  it('runs an animation only when motion is allowed', () => {
    const moving = rules.filter((rule) => rule.includes('animation:'));
    expect(moving).toHaveLength(1);
    expect(moving[0]).toMatch(/^@media \(prefers-reduced-motion: no-preference\) \{/);
    expect(moving[0]).toContain('animation: mb-style-float 4000ms ease-in-out infinite');
  });

  it('plays a one-shot animation once and keeps its end state', () => {
    const once = rulesOf(
      styled(hero, { title: { animation: { preset: 'fade_in', duration: 600 } } }),
    );
    expect(once.join('\n')).toContain('animation: mb-style-fade-in 600ms ease-out both');
  });
});

describe('budgets of the compiler', () => {
  const titled = (count: number) =>
    site.sections.slice(0, count).map((section) => ({ ...section, style: { title: { glass } } }));

  it('draws glass for 6 elements of the page and none for the rest', () => {
    const sections = titled(7).map((section) => sectionSchema.parse(section));
    const css = compileSiteStyles(sections, site.theme);
    const withGlass = sections.filter((section) =>
      css.get(section.id)?.includes('backdrop-filter: blur'),
    );
    expect(LIMITS.glassElements).toBe(6);
    expect(withGlass.map((section) => section.id)).toEqual(
      sections.slice(0, 6).map((section) => section.id),
    );
    expect(css.get(sections[6]?.id ?? '')).toBeUndefined();
  });

  it('weights a card by the cards drawn', () => {
    const pricing = site.sections.find((section) => section.type === 'pricing');
    if (!pricing) throw new Error('fixture');
    const section = sectionSchema.parse({ ...pricing, style: { card: { glass } } });
    const budget = newStyleBudget();
    compileSectionStyle(section, site.theme, budget);
    expect(budget.glass).toBe(LIMITS.glassElements - pricing.items.length);
  });

  it('draws nothing for an old site and for a style the schema refuses', () => {
    expect(compileSiteStyles(site.sections, site.theme).size).toBe(0);
    const broken = { ...hero, style: { title: { opacity: 500 } } } as unknown as Section;
    expect(compileSectionStyle(broken, site.theme, newStyleBudget())).toEqual([]);
    const twice = {
      ...hero,
      style: {
        card: { animation: { preset: 'float', duration: 4000 } },
        title: { animation: { preset: 'pulse', duration: 4000 } },
      },
    } as unknown as Section;
    expect(compileSectionStyle(twice, site.theme, newStyleBudget())).toEqual([]);
  });

  it('compiles a styled page far inside the time of a frame set aside for it', () => {
    const sections = site.sections.map((section) =>
      sectionSchema.parse({
        ...section,
        style: { section: { opacity: 95 }, card: everything, title: still },
      }),
    );
    const started = performance.now();
    compileSiteStyles(sections, site.theme);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe('markup', () => {
  it('does not change when a style is set, because the style never reaches an attribute', () => {
    const plain = html([hero, benefits]);
    const decorated = html([
      styled(hero, { title: everything, section: { opacity: 50 } }),
      styled(benefits, { card: everything, background: still }),
    ]);
    expect(decorated).toBe(plain);
    expect(decorated).not.toContain('url(');
  });
});

describe('style sheet of the document', () => {
  class FakeSheet {
    text = '';
    replaceSync(text: string) {
      this.text = text;
    }
  }

  const fakeDocument = () => {
    const doc = {
      adoptedStyleSheets: [] as FakeSheet[],
      defaultView: { CSSStyleSheet: FakeSheet },
    };
    return doc as unknown as Document & { adoptedStyleSheets: FakeSheet[] };
  };

  it('adopts one sheet per document and joins the rules of every owner', () => {
    const doc = fakeDocument();
    setStyleRules(doc, 'a', '.a { opacity: 1 }');
    setStyleRules(doc, 'b', '.b { opacity: 0.5 }');
    expect(doc.adoptedStyleSheets).toHaveLength(1);
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.a { opacity: 1 }\n.b { opacity: 0.5 }');
  });

  it('replaces the rules of an owner and drops them when the owner leaves', () => {
    const doc = fakeDocument();
    setStyleRules(doc, 'a', '.a { opacity: 1 }');
    setStyleRules(doc, 'b', '.b { opacity: 0.5 }');
    setStyleRules(doc, 'a', '.a { opacity: 0.2 }');
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.a { opacity: 0.2 }\n.b { opacity: 0.5 }');
    setStyleRules(doc, 'a', undefined);
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.b { opacity: 0.5 }');
    setStyleRules(doc, 'b', undefined);
    expect(doc.adoptedStyleSheets[0]?.text).toBe('');
  });

  it('keeps documents apart', () => {
    const first = fakeDocument();
    const second = fakeDocument();
    setStyleRules(first, 'a', '.a { opacity: 1 }');
    setStyleRules(second, 'a', '.b { opacity: 0.5 }');
    expect(first.adoptedStyleSheets[0]?.text).toBe('.a { opacity: 1 }');
    expect(second.adoptedStyleSheets[0]?.text).toBe('.b { opacity: 0.5 }');
  });

  it('does nothing, and never throws, where constructable sheets do not exist', () => {
    const bare = { defaultView: { CSSStyleSheet: FakeSheet } } as unknown as Document;
    const noView = { adoptedStyleSheets: [] } as unknown as Document;
    expect(() => {
      setStyleRules(bare, 'a', '.a { opacity: 1 }');
      setStyleRules(noView, 'a', '.a { opacity: 1 }');
    }).not.toThrow();
    expect(
      (noView as unknown as { adoptedStyleSheets: unknown[] }).adoptedStyleSheets,
    ).toHaveLength(0);
  });
});
