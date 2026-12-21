import { LIMITS, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { applied, apply, expectRefused, fixtureSite, MARE, MISSING_ID } from './tools-fixture.ts';

const site = fixtureSite();

const STYLE = {
  name: 'Neon do mar',
  text: '#0e6e78',
  border: { width: 2, color: '#0E6E78' },
  radius: 999,
  glow: { size: 18, color: '#0E6E78' },
  animation: 'brilhar',
};

const create = (kind: string, style: unknown = STYLE) => ({ kind, style });

function withOwn(count: number): Site {
  const buttons = Array.from({ length: count }, (_, index) => ({
    ...STYLE,
    text: '#0E6E78',
    animation: 'brilhar' as const,
    id: `ownstyle${String(index).padStart(3, '0')}`,
  }));
  return { ...site, customStyles: { ...site.customStyles, buttons } };
}

describe('create_custom_style', () => {
  it.each(['buttons', 'cards'] as const)('adds an own %s style and uses it', (kind) => {
    const next = applied(site, 'create_custom_style', create(kind));
    const [created] = next.customStyles[kind];
    expect(created).toEqual({ ...STYLE, text: '#0E6E78', id: 'new00000001' });
    const slot = kind === 'buttons' ? 'customButton' : 'customCard';
    expect(next.theme[slot]).toBe('new00000001');
    expect(next.sections).toEqual(site.sections);
  });

  it('accepts a style with only a name', () => {
    const next = applied(site, 'create_custom_style', create('cards', { name: 'Simples' }));
    expect(next.customStyles.cards).toEqual([{ name: 'Simples', id: 'new00000001' }]);
  });

  it('fills the catalog up to its limit and refuses one more', () => {
    const almost = withOwn(LIMITS.customStyles - 1);
    expect(
      applied(almost, 'create_custom_style', create('buttons')).customStyles.buttons,
    ).toHaveLength(LIMITS.customStyles);
    expectRefused(
      withOwn(LIMITS.customStyles),
      'create_custom_style',
      create('buttons'),
      'ai.tool_rejected',
    );
  });

  it.each([
    ['raw css', { ...STYLE, css: 'background:url(x)' }],
    ['an unknown property', { ...STYLE, backgroundImage: 'url(x)' }],
    ['a property inside a value', { ...STYLE, text: '#000000;background:url(x)' }],
    ['a named color', { ...STYLE, text: 'red' }],
    ['an extra key in the glow', { ...STYLE, glow: { size: 10, color: '#000000', spread: 4 } }],
    [
      'a glow over the limit',
      { ...STYLE, glow: { size: LIMITS.customGlow + 1, color: '#000000' } },
    ],
    ['a radius over the limit', { ...STYLE, radius: LIMITS.customRadius + 1 }],
    ['a fractional border', { ...STYLE, border: { width: 1.5, color: '#000000' } }],
    ['an unknown animation', { ...STYLE, animation: 'girar' }],
    [
      'both a fill and a gradient',
      { ...STYLE, fill: '#000000', gradient: { from: '#000000', to: '#FFFFFF', angle: 90 } },
    ],
    ['a missing name', { radius: 4 }],
    ['an id chosen by the model', { ...STYLE, id: 'mychosenid1' }],
  ])('refuses %s', (_label, style) => {
    expectRefused(site, 'create_custom_style', create('buttons', style), 'ai.tool_args_invalid');
  });

  it.each(['fonts', 'menus', '', undefined])('refuses the catalog %j', (kind) => {
    expectRefused(site, 'create_custom_style', { kind, style: STYLE }, 'ai.tool_args_invalid');
  });

  it('refuses extra arguments', () => {
    expectRefused(
      site,
      'create_custom_style',
      { ...create('buttons'), apply: false },
      'ai.tool_args_invalid',
    );
  });

  it('keeps refusal params free of model values', () => {
    const result = apply(
      site,
      'create_custom_style',
      create('buttons', { ...STYLE, text: 'javascript:x' }),
    );
    expect(result).toEqual({
      ok: false,
      code: 'ai.tool_args_invalid',
      params: { tool: 'create_custom_style', paths: 'style.text' },
    });
  });
});

describe('set_theme with own styles', () => {
  const own = withOwn(2);

  it('picks an own style that exists in this site', () => {
    expect(applied(own, 'set_theme', { customButton: 'ownstyle001' }).theme.customButton).toBe(
      'ownstyle001',
    );
  });

  it.each([
    [{ customButton: MISSING_ID }],
    [{ customCard: 'ownstyle000' }],
    [{ customButton: 'otherstyle01', button: 'neon' }],
  ])('refuses a style that is not in this site: %j', (args) => {
    expectRefused(own, 'set_theme', args, 'ai.tool_target_missing');
  });

  it('drops the own style when a built-in style is chosen', () => {
    const picked = applied(own, 'set_theme', { customButton: 'ownstyle000' });
    const next = applied(picked, 'set_theme', { button: 'neon' });
    expect(next.theme.button).toBe('neon');
    expect(next.theme).not.toHaveProperty('customButton');
    expect(next.customStyles).toEqual(picked.customStyles);
  });

  it('keeps the own style when other fields change', () => {
    const picked = applied(own, 'set_theme', { customButton: 'ownstyle000' });
    expect(applied(picked, 'set_theme', { accent: '#112233' }).theme.customButton).toBe(
      'ownstyle000',
    );
  });
});

describe('create_custom_style for a background', () => {
  const PRESET = { name: 'Areia', background: { type: 'cor' as const, color: '#F4E9D8' } };
  const [first] = site.sections;
  if (!first) throw new Error('no section');
  const save = (extra: object = {}) => ({ kind: 'backgrounds', preset: PRESET, ...extra });

  it('saves the preset to the catalog without touching the page', () => {
    const next = applied(site, 'create_custom_style', save());
    expect(next.customStyles.backgrounds).toEqual([{ ...PRESET, id: 'new00000001' }]);
    expect(next.sections).toEqual(site.sections);
    expect(next.theme).toEqual(site.theme);
  });

  it('also uses it on the section asked for', () => {
    const next = applied(site, 'create_custom_style', save({ sectionId: first.id }));
    expect(next.sections[0]?.background).toEqual(PRESET.background);
    expect(next.sections.slice(1)).toEqual(site.sections.slice(1));
  });

  it('saves an animated preset without using it when the page has no room for another', () => {
    const animated = {
      ...site,
      sections: site.sections.map((section, index) =>
        index > 0 && index <= LIMITS.mareSections ? { ...section, background: MARE } : section,
      ),
    };

    const next = applied(
      animated,
      'create_custom_style',
      save({ preset: { name: 'Ondas', background: MARE }, sectionId: first.id }),
    );

    expect(next.customStyles.backgrounds).toEqual([
      { name: 'Ondas', background: MARE, id: 'new00000001' },
    ]);
    expect(next.sections).toEqual(animated.sections);
  });

  it('refuses a section that is not in this site', () => {
    expectRefused(
      site,
      'create_custom_style',
      save({ sectionId: MISSING_ID }),
      'ai.tool_target_missing',
    );
  });

  it('refuses one more than the limit', () => {
    const backgrounds = Array.from({ length: LIMITS.customStyles }, (_, index) => ({
      ...PRESET,
      id: `mybackg${String(index).padStart(3, '0')}`,
    }));
    const full = { ...site, customStyles: { ...site.customStyles, backgrounds } };
    expectRefused(full, 'create_custom_style', save(), 'ai.tool_rejected');
  });

  it.each([
    ['no preset', { kind: 'backgrounds' }],
    ['a style instead of a preset', { kind: 'backgrounds', style: STYLE }],
    ['a style next to the preset', save({ style: STYLE })],
    ['a preset for a button', { kind: 'buttons', preset: PRESET }],
    ['a section for a button', { kind: 'buttons', style: STYLE, sectionId: first.id }],
    ['an image preset', save({ preset: { name: 'Foto', background: { type: 'imagem' } } })],
    ['an id chosen by the model', save({ preset: { ...PRESET, id: 'mychosenid1' } })],
  ])('refuses %s', (_label, args) => {
    expectRefused(site, 'create_custom_style', args, 'ai.tool_args_invalid');
  });
});
