import { contrast, presetAnimation, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { gradientEnd, onColor, sectionPalette } from '../src/colors.ts';
import { compileSectionStyle, newStyleBudget, compileSiteStyles } from '../src/style-css.ts';
import { hexOf, mixRgb, rgbOf, type Rgb } from '../src/style-tone.ts';
import { navPalette } from '../src/nav-palette.ts';
import type { Section } from '../src/types.ts';
import { matchedElements } from '../src/style-match.ts';
import { styles } from './styles-source.ts';
import { benefits, faq, hero, html, pricing, site } from './fixtures.ts';
import {
  declaration,
  failures,
  FLOOR,
  ground,
  inkOf,
  paintOf,
  pick,
  readRule,
  ROUNDS,
  seeded,
  styleOf,
  whole,
  type Base,
  type Random,
} from './style-model.ts';

const cardSection = (
  type: 'contact' | 'newsletter' | 'map' | 'testimonials',
  id: string,
  content: object,
  items: object[],
) =>
  sectionSchema.parse({
    ...faq,
    id,
    type,
    variant: type === 'testimonials' ? 'cards' : 'padrao',
    content,
    items,
    hide: {},
    offsets: {},
    animation: presetAnimation(type, 'padrao'),
  });

const contact = cardSection(
  'contact',
  'contactsec1',
  { title: 'Talk to us', button: 'Send message' },
  [
    { id: 'field000001', label: 'Your name', type: 'name', required: true },
    { id: 'field000002', label: 'Your e-mail', type: 'email', required: true },
  ],
);

const newsletter = cardSection(
  'newsletter',
  'newslettr01',
  { title: 'Stay close', button: 'Join', consent: 'I agree to receive e-mails' },
  [],
);

const place = cardSection('map', 'mapsection1', { title: 'Find us' }, []);

const praise = cardSection('testimonials', 'testimon001', { title: 'Kind words' }, [
  { id: 'quote000001', text: 'Loved every piece.', author: 'Ana' },
  { id: 'quote000002', text: 'Fast and careful.', author: 'Rui' },
]);

describe('whole section styles over the paint stack the browser draws', () => {
  it('keep every ink at 4.5 to 1 for random styles of every target', () => {
    const random = seeded(31_415_926);
    let checked = 0;
    for (let round = 0; round < ROUNDS; round += 1) {
      const base = pick(random, [hero, benefits, pricing, contact, newsletter, place, praise]);
      const style = styleOf(random);
      if (!sectionSchema.safeParse({ ...base, style }).success) continue;
      const theme = {
        ...site.theme,
        pageBg: hexOf([whole(random, 0, 255), whole(random, 0, 255), whole(random, 0, 255)]),
      };
      checked += 1;
      expect(failures(base, style, theme, random), `${base.type} ${JSON.stringify(style)}`).toEqual(
        [],
      );
    }
    expect(checked).toBeGreaterThan(ROUNDS / 4);
  }, 240_000);
});

const WHITE_CARD = { background: [{ type: 'solid', color: '#FFFFFF' }] };

const GLASSY_BUTTON = { background: [{ type: 'solid', color: 'rgba(255, 255, 255, 0.1)' }] };

const DARK_PAGE = { ...site.theme, pageBg: '#0B0B10' };

function buttonRatio(rules: readonly string[], section: Base, behind: Rgb, random: Random) {
  const paint = paintOf(rules, section, ' .mb-button');
  const ink = inkOf(rules, section, ' .mb-button', '#000000');
  if (!paint) return Number.POSITIVE_INFINITY;
  const own = ground(paint, behind, random, false);
  return contrast(hexOf(ink), hexOf(own));
}

describe('legibility holds by construction', () => {
  it.each([contact, newsletter, place, praise, pricing])(
    'judges a translucent button of the %# form against its section and the white card',
    (base) => {
      const section = sectionSchema.parse({
        ...base,
        style: { card: WHITE_CARD, button: GLASSY_BUTTON },
      });
      const rules = compileSectionStyle(section, DARK_PAGE, newStyleBudget()).rules;
      const random = seeded(7);
      const own = sectionPalette(section.background, DARK_PAGE.pageBg, DARK_PAGE.accent).stops;
      for (const behind of [...own, '#FFFFFF']) {
        expect(buttonRatio(rules, section, rgbOf(behind), random), behind).toBeGreaterThanOrEqual(
          FLOOR,
        );
      }
    },
  );

  it('raises a faded section until a black card still reads on a white page', () => {
    const section = sectionSchema.parse({
      ...benefits,
      style: {
        section: { opacity: 40 },
        card: { background: [{ type: 'solid', color: '#000000' }] },
      },
    });
    const rules = compileSectionStyle(section, site.theme, newStyleBudget()).rules;
    const faded = Number(declaration(readRule(rules, section, ''), 'opacity') ?? 1);
    expect(faded).toBeGreaterThan(0.4);
    expect(failures(benefits, section.style ?? {}, site.theme, seeded(11))).toEqual([]);
  });

  it('raises the opacity of a title that would fade out of reach of the contrast', () => {
    const section = sectionSchema.parse({ ...hero, style: { title: { opacity: 40 } } });
    const rules = compileSectionStyle(section, site.theme, newStyleBudget()).rules;
    const shown = Number(declaration(readRule(rules, section, ' .mb-title'), 'opacity') ?? 1);
    expect(shown).toBeGreaterThan(0.4);
    expect(failures(hero, section.style ?? {}, site.theme, seeded(12))).toEqual([]);
  });

  it('shrinks or cancels a transform on a narrow screen and never moves it', () => {
    const section = sectionSchema.parse({
      ...benefits,
      style: {
        card: { transform: { scale: 100, translateX: 24, translateY: 24 } },
        title: { transform: { scale: 90, translateX: -24, translateY: 16 } },
      },
    });
    const text = compileSectionStyle(section, site.theme, newStyleBudget()).rules.join('\n');
    expect(text).toContain('@container (max-width: 640px) {');
    expect(text).not.toContain('@media (max-width: 640px)');
    expect(text).toMatch(/\(max-width: 640px\) \{ [^}]*\.mb-card \{ transform: none \} \}/);
    expect(text).toMatch(
      /\(max-width: 640px\) \{ [^}]*\.mb-title \{ transform: scale\(0\.9\) \} \}/,
    );
  });

  it('cancels the sideways move of text below a wide container', () => {
    const section = sectionSchema.parse({
      ...benefits,
      style: {
        card: { transform: { scale: 100, translateX: 24, translateY: 20 } },
        title: { transform: { translateX: -24 } },
        button: { transform: { scale: 90, translateY: 8 } },
      },
    });
    const text = compileSectionStyle(section, site.theme, newStyleBudget()).rules.join('\n');
    expect(text).toMatch(
      /\(max-width: 1400px\) \{ [^}]*\.mb-card \{ transform: translate\(0px, 20px\) scale\(1\) \} \}/,
    );
    expect(text).toMatch(/\(max-width: 1400px\) \{ [^}]*\.mb-title \{ transform: none \} \}/);
    expect(text).not.toMatch(/\(max-width: 1400px\) \{ [^}]*\.mb-button/);
    expect(text.indexOf('(max-width: 1400px)')).toBeLessThan(text.indexOf('(max-width: 640px)'));
  });

  it('caps the corners of a card of the bare theme card style as well', () => {
    const section = sectionSchema.parse({
      ...pricing,
      style: { card: { radius: { topLeft: 64, bottomRight: 64 } } },
    });
    const radiusOf = (card: 'limpo' | 'borda') => {
      const rules = compileSectionStyle(section, { ...site.theme, card }, newStyleBudget()).rules;
      return declaration(readRule(rules, section, ' .mb-card'), 'border-top-left-radius');
    };
    expect(radiusOf('limpo')).toBe('12px');
    expect(radiusOf('borda')).toBe('64px');
  });

  it('judges a faded plain card against every card ground, with accents near the floor', () => {
    const style = { section: { opacity: 70 }, card: { opacity: 70 } };
    for (const accent of ['#767676', '#808080', '#6B7280', '#0E7490', '#B45309']) {
      for (const base of [benefits, pricing]) {
        const theme = { ...site.theme, accent };
        expect(failures(base, style, theme, seeded(5)), `${base.type} ${accent}`).toEqual([]);
      }
    }
  });

  it('judges a faded button against the gradient fill of the default button too', () => {
    const accent = '#1D4ED8';
    const section = sectionSchema.parse({ ...hero, style: { button: { opacity: 40 } } });
    for (const accent2 of ['#FFFFFF', '#FDE68A', '#7DD3FC']) {
      const theme = { ...DARK_PAGE, accent, accent2 };
      const rules = compileSectionStyle(section, theme, newStyleBudget()).rules;
      const opacity = Number(declaration(readRule(rules, section, ' .mb-button'), 'opacity') ?? 1);
      const page = rgbOf(theme.pageBg);
      const shown = (color: string) => hexOf(mixRgb(page, rgbOf(color), opacity));
      const ink = onColor(accent);
      for (const fill of [accent, gradientEnd(accent, accent2, ink)]) {
        expect(contrast(shown(ink), shown(fill)), `${accent2} ${fill}`).toBeGreaterThanOrEqual(
          FLOOR,
        );
      }
    }
  });

  it('caps the corners of a bare card at the room above its first line', () => {
    const section = sectionSchema.parse({
      ...benefits,
      variant: 'limpo',
      style: { card: { radius: { topLeft: 40, topRight: 30 } } },
    });
    const rule = readRule(
      compileSectionStyle(section, site.theme, newStyleBudget()).rules,
      section,
      ' .mb-card',
    );
    expect(declaration(rule, 'border-top-left-radius')).toBe('12px');
  });

  it('never fades a section that carries free elements', () => {
    const star = {
      id: 'freestar001',
      kind: 'estrela',
      spin: false,
      x: 100,
      y: 40,
      w: 200,
      rot: 0,
      z: 1,
      opacity: 100,
    };
    const styled = (free: object[]) =>
      sectionSchema.parse({ ...faq, free, style: { section: { opacity: 90 }, card: WHITE_CARD } });
    const opacityOf = (section: Base) =>
      declaration(
        readRule(compileSectionStyle(section, site.theme, newStyleBudget()).rules, section, ''),
        'opacity',
      );
    expect(opacityOf(styled([]))).toBe('0.9');
    expect(opacityOf(styled([star]))).toBeUndefined();
  });

  it('judges a faded button against the ink and fill of the own button style', () => {
    const custom = { cardFills: [], button: [{ ink: '#111111', grounds: ['#FFD400'] }], card: [] };
    const section = sectionSchema.parse({ ...hero, style: { button: { opacity: 40 } } });
    const rules = compileSectionStyle(section, DARK_PAGE, newStyleBudget(), custom).rules;
    const opacity = Number(declaration(readRule(rules, section, ' .mb-button'), 'opacity') ?? 1);
    const page = rgbOf(DARK_PAGE.pageBg);
    const shown = (color: string) => hexOf(mixRgb(page, rgbOf(color), opacity));
    expect(contrast(shown('#111111'), shown('#FFD400'))).toBeGreaterThanOrEqual(FLOOR);
  });

  it('hands the settled palette of a styled section to the menu and to the section', () => {
    const section = sectionSchema.parse({
      ...hero,
      background: { type: 'cor', color: '#FFFFFF' },
      style: { section: { background: [{ type: 'solid', color: '#000000' }] } },
    });
    const { looks } = compileSiteStyles([section], site.theme);
    const look = looks.get(section.id);
    expect(look).toBeDefined();
    const candidate = { ...site, nav: { ...site.nav, style: 'linha' as const } };
    const before = navPalette(candidate, section, new Map());
    const after = navPalette(candidate, section, looks);
    expect(contrast(after.fg, '#000000')).toBeGreaterThanOrEqual(FLOOR);
    expect(contrast(before.fg, '#000000')).toBeLessThan(FLOOR);
    const markup = html([section]);
    expect(markup).toContain(`--mb-fg:${look?.fg ?? 'missing'}`);
  });

  it('counts the hosted form of a testimonials section in the glass budget', () => {
    const testimonials = { ...benefits, type: 'testimonials' } as unknown as Section;
    expect(matchedElements(testimonials, 'card')).toBe(benefits.items.length + 1);
    expect(matchedElements(testimonials, 'button')).toBe(2);
  });

  it('lets a paused entrance animation print visible', () => {
    const print = styles.slice(styles.indexOf('@media print'));
    const block = print.slice(0, print.indexOf('.mb-dock'));
    for (const selector of ['.mb-section::after', '.mb-button', '.mb-card']) {
      expect(block).toContain(selector);
    }
    expect(block).toContain('animation: none !important');
  });
});
