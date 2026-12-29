import {
  contrast,
  LIMITS,
  sectionSchema,
  sectionStyleSchema,
  TEXT_CONTRAST,
  worstContrast,
  type StyleFill,
} from '@marea/schema';
import { describe, expect, it, vi } from 'vitest';
import { groundsPalette, luminance, mix } from '../src/colors.ts';
import {
  compileSectionStyle,
  compileSiteStyles,
  isSafeRule,
  newStyleBudget,
  scopeOf,
} from '../src/style-css.ts';
import { settle } from '../src/style-grounds.ts';
import { hexOf, rgbOf } from '../src/style-tone.ts';
import { animatesStyle, matchedElements } from '../src/style-match.ts';
import { setStyleRules } from '../src/style-sheet.ts';
import styles from '../src/styles.css?raw';
import { benefits, cardFan, hero, html, pricing, site } from './fixtures.ts';

type Section = typeof hero | typeof benefits | typeof pricing | typeof cardFan;

const DARK = { ...site.theme, pageBg: '#0B0B10' };

const stops = [
  { color: '#112233', position: 10 },
  { color: '#445566', position: 90 },
];

const glass = { blur: 10, saturation: 150, tint: '#FFFFFF', opacity: 40, highlight: false };

const paintOnly = {
  background: [
    { type: 'linear', angle: 135, stops },
    { type: 'radial', shape: 'ellipse', x: 30, y: 70, stops },
    { type: 'conic', angle: 90, x: 20, y: 40, stops },
  ],
  glass,
  shadows: [{ x: 2, y: 6, blur: 8, spread: 1, color: 'rgba(0, 0, 0, 0.3)', inset: false }],
  border: { width: 2, style: 'dotted', color: '#EEEEEE' },
  radius: { topLeft: 12, topRight: 8, bottomRight: 4, bottomLeft: 12 },
};

const pilled = { topLeft: 20, topRight: 'pill', bottomRight: 4, bottomLeft: 48 };

const move = { scale: 96, translateX: 4, translateY: -1 };

const overlayOnly = {
  background: paintOnly.background,
  glass,
  shadows: paintOnly.shadows,
  border: paintOnly.border,
};

const everyTarget = {
  section: { ...paintOnly, opacity: 90 },
  background: { ...overlayOnly, opacity: 90 },
  card: {
    ...paintOnly,
    opacity: 90,
    transform: move,
    animation: { preset: 'float', duration: 6000 },
  },
  button: { ...paintOnly, radius: pilled, transform: move },
  title: { ...paintOnly, transform: move },
  image: { ...paintOnly, radius: pilled, blend: 'multiply', filter: { blur: 2 } },
};

const solid = (color: string): StyleFill => ({ type: 'solid', color });

type HexSettle = Omit<
  Parameters<typeof settle>[0],
  'under' | 'back' | 'look' | 'pairs' | 'plainCards' | 'veils'
> & {
  under: string[];
};

function settleHex(input: HexSettle) {
  const under = input.under.map(rgbOf);
  const result = settle({
    ...input,
    under,
    back: under,
    look: undefined,
    pairs: [],
    plainCards: false,
    veils: [],
  });
  return { ...result, grounds: result.grounds.map(hexOf) };
}

const styled = <T extends Section>(section: T, style: unknown, extra: object = {}): T =>
  sectionSchema.parse({ ...section, ...extra, style }) as T;

const compile = (section: Section, theme = site.theme) =>
  compileSectionStyle(section, theme, newStyleBudget()).rules;

const ruleOf = (rules: string[], section: Section, part = '') =>
  rules.find((rule) => rule.startsWith(`${scopeOf(section.id)}${part} {`));

const read = (rule: string | undefined, property: string) =>
  new RegExp(`[{;] ${property}: ([^;}]*)`)
    .exec(rule ?? '')?.[1]
    ?.replace(' !important', '')
    .trim();

const inkOf = (rule: string | undefined) => read(rule, 'color') ?? '';

const sectionInk = (rules: string[]) =>
  rules.find((rule) => rule.includes('--mb-fg') && rule.endsWith('!important }'));

describe('compiled rules', () => {
  const section = styled(benefits, everyTarget);
  const rules = compile(section);

  it('compile every target and stay under the section', () => {
    expect(rules.length).toBeGreaterThan(12);
    for (const rule of rules) expect(rule).toContain(scopeOf(benefits.id));
  });

  it('use only the properties of the closed list', () => {
    const allowed = new Set([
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
      'animation-play-state',
      'color',
    ]);
    const used = new Set(
      rules.flatMap((rule) =>
        Array.from(rule.matchAll(/(?:^|[{;]\s*)(-{0,2}[a-z][a-z-]*):/g), (match) => match[1] ?? ''),
      ),
    );
    for (const property of used) {
      expect(allowed.has(property) || /^--mb-[a-z-]+$/.test(property), property).toBe(true);
    }
  });

  it('never write url(), a fixed or sticky position, an escape or markup', () => {
    for (const rule of rules) {
      expect(rule).not.toMatch(/url\(|image-set|@import|expression|fixed|sticky|[\\<>']/i);
    }
  });

  it('write a z-index only on the background overlay and only inside the section', () => {
    const indexed = rules.filter((rule) => rule.includes('z-index'));
    expect(indexed).toHaveLength(1);
    expect(indexed[0]).toContain(`${scopeOf(benefits.id)}::after`);
    expect(indexed[0]).toContain('z-index: 1;');
    expect(indexed[0]).toContain('pointer-events: none');
  });

  it('own the paint of a repainted element, image and color both', () => {
    for (const part of [' .mb-card', ' .mb-button', ' .mb-title', '::after']) {
      const rule = ruleOf(rules, benefits, part);
      expect(rule, part).toContain('background-image:');
      expect(rule, part).toContain('background-color:');
    }
  });

  it('beat the inline palette of the section for paint and ink, and only for those', () => {
    const own = ruleOf(rules, benefits);
    expect(read(own, 'background-image')).toContain('linear-gradient(135deg');
    expect(own).toContain('background-image: linear-gradient');
    expect(own).toMatch(/background-color: [^;]+ !important/);
    expect(own).toMatch(/border: 2px dotted #EEEEEE;/);
    expect(own).not.toMatch(/(?:border|opacity|filter): [^;]*!important/);
    expect(
      rules.find((rule) => rule.includes('--mb-fg') && rule.includes('!important')),
    ).toBeDefined();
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

describe('the paint order the browser really uses', () => {
  it('puts a solid black card over its white glass: the text is light, not dark on black', () => {
    const section = styled(benefits, {
      card: { background: [solid('#000000')], glass: { ...glass, opacity: 90 } },
    });
    const card = ruleOf(compile(section), section, ' .mb-card');
    expect(contrast(inkOf(card), '#000000')).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(read(card, 'background-image')).toBe('linear-gradient(#000000, #000000)');
  });

  it('ignores the paint of a section a photo covers and keeps the photo palette', () => {
    const photo = {
      type: 'imagem',
      imageKey: 'sites/test-site/img/abcdefghij.webp',
      effect: 'parada',
      overlay: 25,
    };
    const section = styled(
      hero,
      { section: { background: [solid('#FFFFFF')], glass } },
      { background: photo },
    );
    const rules = compile(section);
    expect(rules.join('\n')).not.toContain('background-image');
    expect(rules.join('\n')).not.toContain('--mb-fg');
  });

  it('lets a section glass replace its gradient and reads the text against the page behind', () => {
    const section = styled(
      hero,
      { section: { glass: { ...glass, tint: '#000000', opacity: 60 } } },
      { background: { type: 'degrade', from: '#FFFFFF', to: '#FFE9D0', angle: 90 } },
    );
    const rules = compile(section);
    expect(read(ruleOf(rules, section), 'background-image')).toBe('none');
    const shown = mix('#FFFFFF', '#000000', 0.6);
    expect(contrast(inkOf(sectionInk(rules)), shown)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it('recomputes the surfaces, not only the text, when a section is repainted dark on a white page', () => {
    const section = styled(pricing, { section: { background: [solid('#0B0B10')] } });
    const rules = compile(section);
    const own = rules.find((rule) => rule.includes('--mb-surface'));
    const [fg, surface, tint, paper] = ['--mb-fg', '--mb-surface', '--mb-tint', '--mb-paper'].map(
      (name) => read(own, name) ?? '',
    );
    expect(own).toContain('!important');
    expect(luminance(fg ?? '#000000')).toBeGreaterThan(luminance(surface ?? '#FFFFFF'));
    for (const ground of [surface, tint, '#0B0B10']) {
      expect(contrast(fg ?? '', ground ?? '')).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
    expect(luminance(paper ?? '#FFFFFF')).toBeLessThan(0.5);
  });

  it('always writes the ink of a repainted card, even when the palette ink would have kept', () => {
    const section = styled(benefits, { card: { background: [solid('#FFFFFF')] } });
    const card = ruleOf(compile(section, DARK), section, ' .mb-card');
    expect(contrast(inkOf(card), '#FFFFFF')).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(card).toContain('--mb-fg:');
    expect(card).toContain('--mb-muted:');
    expect(card).toContain('--mb-accent-text:');
  });

  it('reads a translucent button against what is behind it, the plan card on a pricing section', () => {
    const section = styled(pricing, {
      card: { background: [solid('#FFFFFF')] },
      button: { background: [solid('rgba(0, 0, 0, 0.3)')] },
    });
    const button = ruleOf(compile(section, DARK), section, ' .mb-button');
    expect(read(button, 'background-color')).toBe('transparent');
    expect(contrast(inkOf(button), mix('#FFFFFF', '#000000', 0.3))).toBeGreaterThanOrEqual(
      TEXT_CONTRAST,
    );
    expect(luminance(inkOf(button))).toBeLessThan(0.3);
  });

  it('counts the opacity of the background overlay as paint', () => {
    const section = styled(hero, { background: { background: [solid('#000000')], opacity: 40 } });
    const rules = compile(section);
    const own = sectionInk(rules);
    const shown = mix('#FFFFFF', '#000000', 0.4);
    expect(contrast(inkOf(own), shown)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(luminance(inkOf(own))).toBeLessThan(0.3);
    expect(ruleOf(rules, section, '::after')).toContain('opacity: 0.4');
  });

  it('puts a safe scrim over a black to white gradient, so the text still reads', () => {
    const fills: StyleFill[] = [
      {
        type: 'linear',
        angle: 90,
        stops: [
          { color: '#000000', position: 0 },
          { color: '#FFFFFF', position: 100 },
        ],
      },
    ];
    const result = settleHex({
      under: ['#FFFFFF'],
      fills,
      glass: undefined,
      fade: undefined,
      accent: '#0E6E78',
      mode: 'content',
    });
    expect(result.fills).toHaveLength(2);
    for (const ink of [result.look.fg, result.look.muted, result.look.accentText]) {
      expect(worstContrast(ink, result.grounds)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
    const section = styled(hero, { section: { background: fills } });
    const own = ruleOf(compile(section), section);
    expect(read(own, 'background-image')).toMatch(/^linear-gradient\(rgba\((0|255), /);
  });

  it('falls to a solid backing when glass alone cannot reach the contrast', () => {
    const mid = settleHex({
      under: ['#777777'],
      fills: [],
      glass: { ...glass, tint: '#777777', opacity: 15 },
      fade: undefined,
      accent: '#777777',
      mode: 'content',
    });
    for (const ink of [mid.look.fg, mid.look.muted, mid.look.accentText]) {
      expect(worstContrast(ink, mid.grounds)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });
});

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

function colorOf(random: () => number) {
  const channel = () => Math.floor(random() * 256);
  if (random() < 0.5) {
    return `#${[channel(), channel(), channel()].map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
  }
  return `rgba(${String(channel())}, ${String(channel())}, ${String(channel())}, ${String(Math.round(random() * 100) / 100)})`;
}

function fillOf(random: () => number): StyleFill {
  const kind = Math.floor(random() * 4);
  if (kind === 0) return solid(colorOf(random));
  const count = 2 + Math.floor(random() * 3);
  const positions = Array.from({ length: count }, () => Math.round(random() * 100)).sort(
    (first, second) => first - second,
  );
  const list = positions.map((position) => ({ color: colorOf(random), position }));
  if (kind === 1) return { type: 'linear', angle: Math.round(random() * 360), stops: list };
  const at = { x: Math.round(random() * 100), y: Math.round(random() * 100) };
  if (kind === 2) return { type: 'radial', shape: 'circle', ...at, stops: list };
  return { type: 'conic', angle: Math.round(random() * 360), ...at, stops: list };
}

const toneOf = (value: string) => {
  if (value.startsWith('#')) return { hex: value, alpha: 1 };
  const [red = 0, green = 0, blue = 0, alpha = 1] = value
    .slice(value.indexOf('(') + 1, -1)
    .split(',')
    .map(Number);
  const hex = [red, green, blue].map((value_) => value_.toString(16).padStart(2, '0')).join('');
  return { hex: `#${hex}`.toUpperCase(), alpha };
};

function colorAt(fill: StyleFill, at: number) {
  if (fill.type === 'solid') return toneOf(fill.color);
  const place = at * 100;
  const list = fill.stops;
  const first = list[0];
  const last = list.at(-1);
  if (!first || !last) throw new Error('stops');
  if (place <= first.position) return toneOf(first.color);
  if (place >= last.position) return toneOf(last.color);
  const upper = list.findIndex((stop) => stop.position >= place);
  const high = list[upper];
  const low = list[upper - 1];
  if (!high || !low) throw new Error('stops');
  const span = high.position - low.position || 1;
  const weight = (place - low.position) / span;
  const from = toneOf(low.color);
  const to = toneOf(high.color);
  return {
    hex: mix(from.hex, to.hex, weight),
    alpha: from.alpha + (to.alpha - from.alpha) * weight,
  };
}

type Result = ReturnType<typeof settleHex>;

function paintedAt(result: Result, back: string, tint: string, random: () => number) {
  let ground = result.glass ? mix(back, tint, result.glass.opacity / 100) : back;
  for (const fill of result.fills.toReversed()) {
    const tone = colorAt(fill, random());
    ground = mix(ground, tone.hex, tone.alpha);
  }
  return result.fade === undefined ? ground : mix(back, ground, result.fade / 100);
}

function randomStack(random: () => number) {
  const under = Array.from(
    { length: 1 + Math.floor(random() * 3) },
    () => toneOf(colorOf(random)).hex,
  );
  const fills = Array.from({ length: 1 + Math.floor(random() * 3) }, () => fillOf(random));
  const tint = toneOf(colorOf(random)).hex;
  const level = 15 + Math.floor(random() * 76);
  const wantsGlass = random() < 0.5;
  const fade = random() < 0.4 ? 10 + Math.floor(random() * 90) : undefined;
  const accent = toneOf(colorOf(random)).hex;
  const result = settleHex({
    under,
    fills,
    glass: wantsGlass ? { ...glass, tint, opacity: level } : undefined,
    fade,
    accent,
    mode: 'paint',
  });
  return { under, tint, result };
}

describe('random paint stacks', () => {
  it('always give an ink that reads on every color the stack can paint', () => {
    const random = seeded(20_261_225);
    for (let round = 0; round < 40; round += 1) {
      const { under, tint, result } = randomStack(random);
      const inks = [result.look.fg, result.look.muted, result.look.accentText];
      const grounds = under.flatMap((back) =>
        Array.from({ length: 60 }, () => paintedAt(result, back, tint, random)),
      );
      for (const ink of inks) {
        expect(worstContrast(ink, grounds), `round ${String(round)}`).toBeGreaterThanOrEqual(
          TEXT_CONTRAST,
        );
      }
    }
  }, 240_000);

  it('give a palette that reads on its own grounds, surface and tint', () => {
    const random = seeded(7);
    for (let round = 0; round < 30; round += 1) {
      const grounds = Array.from(
        { length: 1 + Math.floor(random() * 5) },
        () => toneOf(colorOf(random)).hex,
      );
      const { palette, readable } = groundsPalette(grounds, '#0E6E78');
      if (!readable) continue;
      for (const ink of [palette.fg, palette.muted, palette.accentText]) {
        expect(
          worstContrast(ink, [...grounds, palette.surface, palette.tint]),
        ).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      }
    }
  });
});

describe('transparency and motion preferences', () => {
  const section = styled(hero, {
    title: { glass, animation: { preset: 'float', duration: 4000 } },
  });
  const rules = compile(section);

  it('draws an opaque background first and the glass only where backdrop-filter exists', () => {
    expect(rules[0]).toMatch(/background-color: #[0-9A-F]{6}/);
    expect(rules[0]).not.toContain('backdrop-filter');
    const shown = rules.filter((rule) => rule.includes('backdrop-filter: blur'));
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatch(/^@supports \(\(?backdrop-filter/);
    expect(shown[0]).toContain('-webkit-backdrop-filter: blur(10px) saturate(150%)');
    expect(shown[0]).toMatch(/color-mix\(in srgb, #FFFFFF \d+%, transparent\)/);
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

  it('runs an animation only when motion is allowed, and only once the section is revealed', () => {
    const moving = rules.filter((rule) => rule.includes('animation:'));
    expect(moving).toHaveLength(1);
    expect(moving[0]).toMatch(/^@media \(prefers-reduced-motion: no-preference\) \{/);
    expect(moving[0]).toContain('animation: mb-style-float 4000ms ease-in-out infinite');
    expect(moving[0]).toContain(`${scopeOf(hero.id)}[data-reveal="wait"] .mb-title`);
    expect(moving[0]).toContain('animation-play-state: paused');
    expect(animatesStyle(section.style)).toBe(true);
    expect(animatesStyle(styled(hero, { title: { opacity: 80 } }).style)).toBe(false);
  });

  it('plays a one-shot animation once and keeps its end state', () => {
    const once = compile(
      styled(hero, { title: { animation: { preset: 'fade_in', duration: 600 } } }),
    );
    expect(once.join('\n')).toContain('animation: mb-style-fade-in 600ms ease-out both');
  });

  it('drops a shimmer that would replace the filter of the same image', () => {
    const kept = compile(
      styled(benefits, {
        image: { filter: { saturate: 120 }, animation: { preset: 'shimmer', duration: 4000 } },
      }),
    );
    expect(kept.join('\n')).not.toContain('animation:');
    expect(kept.join('\n')).toContain('filter: saturate(120%)');
  });

  it('draws no filter, blend or shimmer on anything that holds text', () => {
    for (const style of [
      { section: { filter: { saturate: 120 } } },
      { card: { filter: { grayscale: 100 } } },
      { title: { filter: { saturate: 120 } } },
      { button: { animation: { preset: 'shimmer', duration: 4000 } } },
      { background: { blend: 'multiply' } },
      { background: { filter: { blur: 4 } } },
    ]) {
      expect(sectionStyleSchema.safeParse(style).success).toBe(false);
      expect(compile({ ...hero, style } as unknown as Section)).toEqual([]);
    }
  });
});

describe('scripted layouts', () => {
  it('leave the transform and the opacity of fan, deck and carousel cards alone', () => {
    const section = styled(cardFan, {
      card: {
        opacity: 80,
        transform: move,
        border: { width: 1, style: 'solid', color: '#FF0000' },
      },
    });
    const card = ruleOf(compile(section), section, ' .mb-card');
    expect(card).toContain('border: 1px solid #FF0000');
    expect(card).not.toContain('transform');
    expect(card).not.toContain('opacity');
  });

  it('still move the cards of a grid', () => {
    const section = styled(benefits, { card: { opacity: 95, transform: move } });
    const card = ruleOf(compile(section), section, ' .mb-card');
    expect(card).toContain('transform: translate(4px, -1px) scale(0.96)');
    expect(Number(read(card, 'opacity') ?? 1)).toBeGreaterThanOrEqual(0.95);
  });
});

describe('budgets of the compiler', () => {
  it('counts the elements really drawn, not only the target', () => {
    expect(matchedElements(benefits, 'card')).toBe(benefits.items.length);
    expect(matchedElements(pricing, 'card')).toBe(pricing.items.length);
    expect(matchedElements(hero, 'card')).toBe(1);
    expect(matchedElements(hero, 'button')).toBe(2);
    expect(matchedElements(pricing, 'button')).toBe(pricing.items.length);
    const withFree = sectionSchema.parse({
      ...hero,
      free: [
        {
          id: 'freebutton01',
          kind: 'botao',
          text: 'Go',
          x: 0,
          y: 0,
          w: 200,
          rot: 0,
          z: 1,
          opacity: 100,
          size: 'm',
        },
      ],
    });
    expect(matchedElements(withFree, 'button')).toBe(3);
    expect(matchedElements(hero, 'title')).toBe(1);
  });

  it('draws glass for 6 elements of the page and none for the rest, in document order', () => {
    const sections = site.sections
      .slice(0, 7)
      .map((section) => sectionSchema.parse({ ...section, style: { title: { glass } } }));
    const css = compileSiteStyles(sections, site.theme).css;
    const withGlass = sections.filter((entry) =>
      css.get(entry.id)?.includes('backdrop-filter: blur'),
    );
    expect(LIMITS.glassElements).toBe(6);
    expect(withGlass.map((entry) => entry.id)).toEqual(
      sections.slice(0, 6).map((entry) => entry.id),
    );
    expect(css.get(sections[6]?.id ?? '')).toBeUndefined();
  });

  it('weights a card by the cards drawn', () => {
    const section = sectionSchema.parse({ ...pricing, style: { card: { glass } } });
    const budget = newStyleBudget();
    compileSectionStyle(section, site.theme, budget);
    expect(budget.glass).toBe(LIMITS.glassElements - pricing.items.length);
  });

  it('draws nothing for an old site, and the schema refuses what would break the budgets', () => {
    expect(compileSiteStyles(site.sections, site.theme).css.size).toBe(0);
    const broken = { title: { opacity: 5 } };
    const twice = {
      card: { animation: { preset: 'float', duration: 4000 } },
      title: { animation: { preset: 'pulse', duration: 4000 } },
    };
    expect(sectionStyleSchema.safeParse(broken).success).toBe(false);
    expect(sectionStyleSchema.safeParse(twice).success).toBe(false);
    expect(compile({ ...hero, style: broken })).toEqual([]);
    expect(compile({ ...hero, style: twice } as unknown as Section)).toEqual([]);
  });

  it('draws nothing for a value that would break out of its rule or crash the page', () => {
    const color = 'red) } body { display: none } .x { a: b(';
    const hostile = [
      {
        card: {
          background: [
            {
              type: 'linear',
              angle: 0,
              stops: [
                { color, position: 0 },
                { color: '#000000', position: 100 },
              ],
            },
          ],
        },
      },
      { card: { border: { width: 1, style: 'solid', color } } },
      { image: { shadows: [{ x: 0, y: 0, blur: 0, spread: 0, color, inset: false }] } },
      { image: { animation: { preset: 5, duration: 4000 } } },
      { image: { animation: { preset: {}, duration: 4000 } } },
    ];
    for (const style of hostile) {
      expect(() => compile({ ...hero, style } as unknown as Section)).not.toThrow();
      expect(compile({ ...hero, style } as unknown as Section)).toEqual([]);
    }
  });

  it('allows one continuous animation in a section and refuses two', () => {
    const one = styled(hero, { title: { animation: { preset: 'float', duration: 4000 } } });
    const two = {
      ...hero,
      style: {
        title: { animation: { preset: 'float', duration: 4000 } },
        image: { animation: { preset: 'pulse', duration: 4000 } },
      },
    } as unknown as Section;

    expect(compile(one).join('\n')).toContain('animation:');
    expect(compile(two)).toEqual([]);
  });

  it('compiles a styled page far inside the time of a frame set aside for it', () => {
    const sections = site.sections.map((section) =>
      sectionSchema.parse({
        ...section,
        style: { section: { opacity: 95 }, card: everyTarget.card, title: { ...paintOnly } },
      }),
    );
    const started = performance.now();
    compileSiteStyles(sections, site.theme);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe('markup', () => {
  it('does not change when a style is set, because the style never reaches an attribute', () => {
    const plain = html([hero, benefits]);
    const decorated = html([
      styled(hero, { title: everyTarget.title, section: { opacity: 50 } }),
      styled(benefits, { card: everyTarget.card, background: everyTarget.background }),
    ]);
    const bare = (markup: string) => markup.replaceAll(/\sstyle="[^"]*"/g, '');
    expect(bare(decorated)).toBe(bare(plain));
    expect(decorated).not.toContain('url(');
  });
});

describe('style sheet of the document', () => {
  class FakeSheet {
    text = '';
    writes = 0;
    replaceSync(text: string) {
      this.text = text;
      this.writes += 1;
    }
  }

  const flush = () => Promise.resolve();

  const fakeDocument = () => {
    const doc = {
      adoptedStyleSheets: [] as FakeSheet[],
      defaultView: { CSSStyleSheet: FakeSheet },
    };
    return doc as unknown as Document & { adoptedStyleSheets: FakeSheet[] };
  };

  it('rewrites the sheet once for all the owners of one render', async () => {
    const doc = fakeDocument();
    for (let index = 0; index < 20; index += 1) {
      setStyleRules(doc, `owner-${String(index)}`, `.s${String(index)} { opacity: 1 }`);
    }
    await flush();
    expect(doc.adoptedStyleSheets[0]?.writes).toBe(1);
    expect(doc.adoptedStyleSheets[0]?.text.split('\n')).toHaveLength(20);
    setStyleRules(doc, 'owner-0', undefined);
    await flush();
    expect(doc.adoptedStyleSheets[0]?.writes).toBe(2);
  });

  it('adopts one sheet per document and joins the rules of every owner', async () => {
    const doc = fakeDocument();
    setStyleRules(doc, 'a', '.a { opacity: 1 }');
    setStyleRules(doc, 'b', '.b { opacity: 0.5 }');
    await flush();
    expect(doc.adoptedStyleSheets).toHaveLength(1);
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.a { opacity: 1 }\n.b { opacity: 0.5 }');
  });

  it('replaces the rules of an owner and drops them when the owner leaves', async () => {
    const doc = fakeDocument();
    setStyleRules(doc, 'a', '.a { opacity: 1 }');
    setStyleRules(doc, 'b', '.b { opacity: 0.5 }');
    setStyleRules(doc, 'a', '.a { opacity: 0.2 }');
    await flush();
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.a { opacity: 0.2 }\n.b { opacity: 0.5 }');
    setStyleRules(doc, 'a', undefined);
    await flush();
    expect(doc.adoptedStyleSheets[0]?.text).toBe('.b { opacity: 0.5 }');
    setStyleRules(doc, 'b', undefined);
    await flush();
    expect(doc.adoptedStyleSheets[0]?.text).toBe('');
  });

  it('keeps documents apart', async () => {
    const first = fakeDocument();
    const second = fakeDocument();
    setStyleRules(first, 'a', '.a { opacity: 1 }');
    setStyleRules(second, 'a', '.b { opacity: 0.5 }');
    await flush();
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

describe('work of compiling styled sections on every key press', () => {
  it('builds the identity of a section once, however often it is compiled', () => {
    const section = styled(hero, { title: { opacity: 90 } });
    const serialized = vi.spyOn(JSON, 'stringify');
    compileSectionStyle(section, site.theme, newStyleBudget());
    const withSection = () =>
      serialized.mock.calls.filter(
        ([value]) => Array.isArray(value) && value.includes(section.style),
      ).length;
    const first = withSection();
    compileSectionStyle(section, site.theme, newStyleBudget());
    compileSectionStyle(section, site.theme, newStyleBudget());
    const total = withSection();
    serialized.mockRestore();
    expect(first).toBe(1);
    expect(total).toBe(1);
  });

  it('still tells two sections with different styles apart', () => {
    const quiet = styled(hero, { section: { background: [solid('#112233')] } });
    const loud = styled(hero, { section: { background: [solid('#ddeeff')] } });
    expect(compile(quiet)).not.toEqual(compile(loud));
  });
});

describe('published sections below the first', () => {
  it('skip layout until they near the screen, and the first one never does', () => {
    const rule = /\.mb-section ~ \.mb-section \{([^}]*)\}/.exec(styles)?.[1] ?? '';
    expect(rule).toContain('content-visibility: auto');
    expect(rule).toContain('contain-intrinsic-size: auto 720px');
    expect(styles).not.toMatch(/\n\.mb-section \{[^}]*content-visibility/);
  });
});
