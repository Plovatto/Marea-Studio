import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  chosenStyle,
  customLookSchema,
  LIMITS,
  siteRulesHold,
  siteSchema,
  type Site,
} from '../src/index.ts';

const NEON = {
  id: 'mystyle001',
  name: 'Neon do mar',
  text: '#0e6e78',
  border: { width: 2, color: '#0E6E78' },
  radius: 999,
  shadow: { y: 8, blur: 24, color: '#000000', opacity: 30 },
  glow: { size: 18, color: '#0E6E78' },
  animation: 'brilhar',
};

const base = siteSchema.parse(example);

function withStyles(
  styles: { buttons?: unknown[]; cards?: unknown[] },
  theme: Record<string, unknown> = {},
): unknown {
  return {
    ...base,
    theme: { ...base.theme, ...theme },
    customStyles: { buttons: styles.buttons ?? [], cards: styles.cards ?? [] },
  };
}

const accepts = (site: unknown) => siteSchema.safeParse(site).success;

const look = (changes: Record<string, unknown>) => ({ ...NEON, ...changes });

describe('custom styles', () => {
  it('stores a style built only from the closed property list and selects it', () => {
    const parsed = siteSchema.parse(
      withStyles(
        { buttons: [NEON], cards: [look({ id: 'mycard0001' })] },
        {
          customButton: NEON.id,
          customCard: 'mycard0001',
        },
      ),
    );
    expect(parsed.customStyles.buttons[0]?.text).toBe('#0E6E78');
    expect(chosenStyle(parsed, 'buttons')?.name).toBe('Neon do mar');
    expect(chosenStyle(parsed, 'cards')?.id).toBe('mycard0001');
    expect(siteRulesHold(parsed)).toBe(true);
  });

  it('keeps sites saved with empty slots valid and without a chosen style', () => {
    expect(chosenStyle(base, 'buttons')).toBeUndefined();
    expect(accepts(withStyles({}))).toBe(true);
  });

  it('accepts a style with only a name', () => {
    expect(accepts(withStyles({ buttons: [{ id: 'mystyle002', name: 'Simples' }] }))).toBe(true);
  });

  it.each([
    ['a raw css string', { css: 'background:url(x)' }],
    ['an unknown property', { backgroundImage: 'url(x)' }],
    ['an extra key inside the shadow', { shadow: { ...NEON.shadow, inset: true } }],
    ['an extra key inside the border', { border: { ...NEON.border, style: 'dashed' } }],
    [
      'an extra key inside the gradient',
      { gradient: { from: '#000000', to: '#FFFFFF', angle: 90, stop: 1 } },
    ],
    ['a color that is not hex', { text: 'red' }],
    ['a css expression as color', { text: '#000000;color:red' }],
    ['an unknown animation', { animation: 'girar' }],
    ['an unknown gradient angle', { gradient: { from: '#000000', to: '#FFFFFF', angle: 45 } }],
    [
      'both a fill and a gradient',
      { fill: '#000000', gradient: { from: '#000000', to: '#FFFFFF', angle: 90 } },
    ],
    ['an empty name', { name: '  ' }],
    ['a name that is too long', { name: 'a'.repeat(LIMITS.customStyleName + 1) }],
    ['a name with a line break', { name: 'a\nb' }],
    ['a bad id', { id: 'Bad id' }],
  ])('rejects %s', (_label, changes) => {
    expect(accepts(withStyles({ buttons: [look(changes)] }))).toBe(false);
  });

  it.each([
    ['radius', { radius: 0 }, { radius: -1 }],
    ['radius', { radius: LIMITS.customRadius }, { radius: LIMITS.customRadius + 1 }],
    [
      'border',
      { border: { width: 1, color: '#000000' } },
      { border: { width: 0, color: '#000000' } },
    ],
    [
      'border',
      { border: { width: LIMITS.customBorder, color: '#000000' } },
      { border: { width: LIMITS.customBorder + 1, color: '#000000' } },
    ],
    [
      'shadow opacity',
      { shadow: { ...NEON.shadow, opacity: LIMITS.customShadowOpacityMin } },
      { shadow: { ...NEON.shadow, opacity: LIMITS.customShadowOpacityMin - 1 } },
    ],
    [
      'shadow opacity',
      { shadow: { ...NEON.shadow, opacity: 100 } },
      { shadow: { ...NEON.shadow, opacity: 101 } },
    ],
    [
      'shadow offset',
      { shadow: { ...NEON.shadow, y: LIMITS.customShadowY } },
      { shadow: { ...NEON.shadow, y: LIMITS.customShadowY + 1 } },
    ],
    [
      'shadow blur',
      { shadow: { ...NEON.shadow, blur: LIMITS.customShadowBlur } },
      { shadow: { ...NEON.shadow, blur: LIMITS.customShadowBlur + 1 } },
    ],
    [
      'shadow blur',
      { shadow: { ...NEON.shadow, blur: 0 } },
      { shadow: { ...NEON.shadow, blur: 1.5 } },
    ],
    [
      'glow',
      { glow: { size: LIMITS.customGlowMin, color: '#000000' } },
      { glow: { size: LIMITS.customGlowMin - 1, color: '#000000' } },
    ],
    [
      'glow',
      { glow: { size: LIMITS.customGlow, color: '#000000' } },
      { glow: { size: LIMITS.customGlow + 1, color: '#000000' } },
    ],
    [
      'name',
      { name: 'a'.repeat(LIMITS.customStyleName) },
      { name: 'a'.repeat(LIMITS.customStyleName + 1) },
    ],
  ])('keeps %s inside its bounds', (_label, edge, outside) => {
    expect(accepts(withStyles({ buttons: [look(edge)] }))).toBe(true);
    expect(accepts(withStyles({ buttons: [look(outside)] }))).toBe(false);
  });

  it('accepts a radial gradient', () => {
    const gradient = { from: '#000000', to: '#FFFFFF', angle: 'radial' };
    expect(accepts(withStyles({ cards: [look({ gradient })] }))).toBe(true);
  });

  it('holds at most the limit of styles per catalog', () => {
    const list = (count: number) =>
      Array.from({ length: count }, (_, index) =>
        look({ id: `mystyle${String(index).padStart(3, '0')}` }),
      );
    expect(accepts(withStyles({ buttons: list(LIMITS.customStyles) }))).toBe(true);
    expect(accepts(withStyles({ cards: list(LIMITS.customStyles + 1) }))).toBe(false);
  });

  it('rejects a repeated id in one catalog', () => {
    expect(accepts(withStyles({ buttons: [NEON, NEON] }))).toBe(false);
  });

  it('rejects an unknown catalog', () => {
    expect(
      accepts({ ...(withStyles({}) as Site), customStyles: { buttons: [], cards: [], fonts: [] } }),
    ).toBe(false);
  });

  it.each([
    ['a style id that is not in this site', { buttons: [NEON] }, { customButton: 'otherstyle01' }],
    ['a button style picked as a card', { buttons: [NEON] }, { customCard: NEON.id }],
    ['a style with no catalog entry at all', {}, { customButton: NEON.id }],
  ])('rejects %s', (_label, styles, theme) => {
    const site = withStyles(styles, theme);
    const result = siteSchema.safeParse(site);
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.some((issue) => issue.message === 'points to a missing style'),
    ).toBe(true);
    expect(siteRulesHold(site as Site)).toBe(false);
  });

  it('validates a look without an id for the assistant', () => {
    const lookOnly = Object.fromEntries(Object.entries(NEON).filter(([key]) => key !== 'id'));
    expect(customLookSchema.safeParse(lookOnly).success).toBe(true);
    expect(customLookSchema.safeParse(NEON).success).toBe(false);
  });
});
