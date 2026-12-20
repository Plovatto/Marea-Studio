import { LIMITS, MARE_COLORS, MARE_RANGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  applied,
  BENEFITS,
  buildSection,
  CTA,
  expectRefused,
  FOREIGN_IMAGE,
  fixtureSite,
  HERO,
  MISSING_ID,
  OWN_IMAGE,
  sectionIn,
  siteWith,
} from './tools-fixture.ts';

const site = fixtureSite();

const mare = {
  type: 'mare',
  preset: 'ocean',
  style: 'silk',
  colors: ['#112233', '#445566'],
  background: '#000000',
  speed: 1,
  scale: 1,
  amplitude: 1,
  warp: 1,
  sheen: 0.5,
  grain: 0.1,
  tilt: 0.2,
  seed: 3,
  pointer: 'lens',
  splash: false,
  parallax: false,
  overlay: 0,
};

const background = (value: unknown, sectionId = HERO) => ({ sectionId, background: value });

describe('set_background', () => {
  it.each([
    [{ type: 'tema' }],
    [{ type: 'cor', color: '#abcdef' }],
    [{ type: 'degrade', from: '#000000', to: '#FFFFFF', angle: 135 }],
    [{ type: 'degrade', from: '#000000', to: '#FFFFFF', angle: 'radial' }],
    [{ type: 'efeito', pattern: 'pontos' }],
    [{ type: 'imagem', imageKey: OWN_IMAGE, effect: 'zoom', overlay: 45 }],
    [mare],
  ])('accepts %j', (value) => {
    const next = applied(site, 'set_background', background(value));
    expect(sectionIn(next, HERO).background.type).toBe(value.type);
    expect(sectionIn(next, BENEFITS)).toEqual(sectionIn(site, BENEFITS));
  });

  it('normalizes color values', () => {
    const next = applied(site, 'set_background', background({ type: 'cor', color: '#abcdef' }));
    expect(sectionIn(next, HERO).background).toEqual({ type: 'cor', color: '#ABCDEF' });
  });

  it('refuses an image of another site', () => {
    expectRefused(
      site,
      'set_background',
      background({ type: 'imagem', imageKey: FOREIGN_IMAGE, effect: 'zoom', overlay: 0 }),
      'ai.tool_target_missing',
    );
  });

  it.each([
    'https://example.com/a.webp',
    'sites/site-one/img/../../site-two/img/abcdefghij01.webp',
    'sites/site-one/img/abcdefghij01.svg',
    'sites/site-one/img/abc.webp',
    '',
  ])('refuses the image key %j', (imageKey) => {
    expectRefused(
      site,
      'set_background',
      background({ type: 'imagem', imageKey, effect: 'zoom', overlay: 0 }),
      'ai.tool_args_invalid',
    );
  });

  describe.each(Object.keys(MARE_RANGES) as (keyof typeof MARE_RANGES)[])('mare %s', (key) => {
    const { min, max } = MARE_RANGES[key];

    it.each([min, max])('accepts %d', (value) => {
      const next = applied(site, 'set_background', background({ ...mare, [key]: value }));
      expect(sectionIn(next, HERO).background).toMatchObject({ [key]: value });
    });

    it.each([min - 0.01, max + 0.01])('refuses %d', (value) => {
      expectRefused(
        site,
        'set_background',
        background({ ...mare, [key]: value }),
        'ai.tool_args_invalid',
      );
    });
  });

  it('accepts 2 to 6 mare colors and refuses 1 and 7', () => {
    const colors = (count: number) =>
      Array.from({ length: count }, (_unused, index) => `#00000${String(index)}`);
    for (const count of [MARE_COLORS.min, MARE_COLORS.max]) {
      applied(site, 'set_background', background({ ...mare, colors: colors(count) }));
    }
    for (const count of [MARE_COLORS.min - 1, MARE_COLORS.max + 1]) {
      expectRefused(
        site,
        'set_background',
        background({ ...mare, colors: colors(count) }),
        'ai.tool_args_invalid',
      );
    }
  });

  it('accepts three animated backgrounds and refuses the fourth', () => {
    let next = site;
    for (const sectionId of [HERO, BENEFITS, CTA]) {
      next = applied(next, 'set_background', background(mare, sectionId));
    }
    expectRefused(next, 'set_background', background(mare, 'pricing0001'), 'ai.tool_rejected');
  });

  it.each([
    [{ type: 'video', src: 'x' }],
    [{ type: 'cor', color: 'blue' }],
    [{ type: 'cor', color: '#000000', style: 'x' }],
    [{ type: 'degrade', from: '#000000', to: '#FFFFFF', angle: 45 }],
    [{ type: 'efeito', pattern: 'confete' }],
    [{ ...mare, overlay: 30 }],
    [{ ...mare, css: 'filter:blur(9px)' }],
    [{ ...mare, pointer: 'sparkle' }],
    [{}],
  ])('refuses %j', (value) => {
    expectRefused(site, 'set_background', background(value), 'ai.tool_args_invalid');
  });

  it('refuses extra arguments and a missing section', () => {
    expectRefused(
      site,
      'set_background',
      { ...background({ type: 'tema' }), class: 'x' },
      'ai.tool_args_invalid',
    );
    expectRefused(
      site,
      'set_background',
      background({ type: 'tema' }, MISSING_ID),
      'ai.tool_target_missing',
    );
  });
});

describe('set_animation', () => {
  const motion = { entrance: 'surgir', duration: 800, delay: 0, easing: 'suave', loop: 'nenhuma' };
  const animation = (sectionId: string, part: string, value: object = motion) => ({
    sectionId,
    part,
    animation: value,
  });

  it('sets the animation of a part and keeps the other parts', () => {
    const first = applied(site, 'set_animation', animation(HERO, 'titulo'));
    const next = applied(
      first,
      'set_animation',
      animation(HERO, 'texto', { ...motion, delay: 150 }),
    );
    expect(sectionIn(next, HERO).animation).toEqual({
      titulo: motion,
      texto: { ...motion, delay: 150 },
    });
  });

  it('sets hover and stagger on a list', () => {
    const value = { ...motion, hover: 'elevar', stagger: 110 };
    const next = applied(site, 'set_animation', animation(BENEFITS, 'itens', value));
    expect(sectionIn(next, BENEFITS).animation).toEqual({ itens: value });
  });

  it.each([
    ['duration', 0, LIMITS.animationDuration],
    ['delay', 0, LIMITS.animationDelay],
  ] as const)('accepts and refuses the %s boundaries', (key, low, high) => {
    for (const value of [low, high]) {
      const next = applied(
        site,
        'set_animation',
        animation(HERO, 'titulo', { ...motion, [key]: value }),
      );
      expect(sectionIn(next, HERO).animation.titulo).toMatchObject({ [key]: value });
    }
    for (const value of [low - 1, high + 1, 1.5]) {
      expectRefused(
        site,
        'set_animation',
        animation(HERO, 'titulo', { ...motion, [key]: value }),
        'ai.tool_args_invalid',
      );
    }
  });

  it('accepts and refuses the stagger boundaries', () => {
    for (const stagger of [0, LIMITS.animationStagger]) {
      applied(
        site,
        'set_animation',
        animation(BENEFITS, 'itens', { ...motion, hover: 'nenhum', stagger }),
      );
    }
    for (const stagger of [-1, LIMITS.animationStagger + 1]) {
      expectRefused(
        site,
        'set_animation',
        animation(BENEFITS, 'itens', { ...motion, hover: 'nenhum', stagger }),
        'ai.tool_args_invalid',
      );
    }
  });

  it('refuses parts the section type does not have', () => {
    expectRefused(
      site,
      'set_animation',
      animation(HERO, 'itens', { ...motion, hover: 'nenhum', stagger: 0 }),
      'ai.tool_rejected',
    );
    expectRefused(site, 'set_animation', animation(BENEFITS, 'midia'), 'ai.tool_rejected');
  });

  it('refuses a hover the part does not allow', () => {
    expectRefused(
      site,
      'set_animation',
      animation(HERO, 'titulo', { ...motion, hover: 'elevar' }),
      'ai.tool_rejected',
    );
    expectRefused(
      site,
      'set_animation',
      animation(HERO, 'botoes', { ...motion, hover: 'inclinar' }),
      'ai.tool_rejected',
    );
  });

  it('refuses a stagger on a section that animates its items as one', () => {
    const stack = siteWith([buildSection('card_stack', 'stack00001')]);
    expectRefused(
      stack,
      'set_animation',
      animation('stack00001', 'itens', { ...motion, stagger: 50 }),
      'ai.tool_rejected',
    );
    applied(stack, 'set_animation', animation('stack00001', 'itens'));
  });

  it.each([
    [animation(HERO, 'cabecalho')],
    [animation(HERO, 'titulo', { ...motion, entrance: 'explodir' })],
    [animation(HERO, 'titulo', { ...motion, easing: 'cubic-bezier(0,0,0,0)' })],
    [animation(HERO, 'titulo', { ...motion, loop: 'infinito' })],
    [animation(HERO, 'titulo', { ...motion, hover: 'explodir' })],
    [animation(HERO, 'titulo', { ...motion, css: 'x' })],
    [animation(HERO, 'titulo', { entrance: 'surgir' })],
    [{ sectionId: HERO, part: 'titulo' }],
  ])('refuses %j', (args) => {
    expectRefused(site, 'set_animation', args, 'ai.tool_args_invalid');
  });

  it('refuses a missing section', () => {
    expectRefused(site, 'set_animation', animation(MISSING_ID, 'titulo'), 'ai.tool_target_missing');
  });
});
