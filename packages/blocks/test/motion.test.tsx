import { presetAnimation, sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { sectionMotion } from '../src/motion.ts';
import { styles } from './styles-source.ts';
import { benefits, cta, hero, html } from './fixtures.ts';

const RISE = { entrance: 'surgir', duration: 800, delay: 100, easing: 'suave', loop: 'nenhuma' };

type Section = Parameters<typeof sectionMotion>[0];

const animated = (section: Section, animation: unknown) =>
  sectionSchema.parse({ ...section, animation });

const motionOf = (section: Section, animation: unknown = {}, energy = 50) =>
  sectionMotion(animated(section, animation), energy);

describe('section motion', () => {
  it('adds nothing to a section without animations', () => {
    const motion = motionOf(hero);
    expect(motion).toEqual({ style: {}, hovers: {}, moving: false });
    expect(html([hero])).not.toContain('--mb-an-');
  });

  it('turns a part into a CSS animation from closed tables only', () => {
    const motion = motionOf(cta, { titulo: RISE });
    expect(motion.moving).toBe(true);
    expect(motion.style).toMatchObject({
      '--mb-an-titulo':
        'mb-in-surgir 800ms cubic-bezier(.2,.7,.2,1) backwards, none 3.600s ease-in-out infinite',
      '--mb-an-titulo-wait': '100ms',
      '--mb-an-titulo-loop': '900ms',
    });
  });

  it.each([
    [20, 1016],
    [50, 800],
    [85, 548],
    [0, 1160],
    [100, 440],
  ])('scales durations with the rhythm %i', (energy, duration) => {
    const motion = motionOf(cta, { titulo: RISE }, energy);
    expect(motion.style['--mb-an-titulo']).toContain(`${String(duration)}ms`);
  });

  it('starts a loop after the entrance, or at once without one', () => {
    const both = motionOf(cta, { titulo: { ...RISE, loop: 'girar' } });
    expect(both.style['--mb-an-titulo']).toContain('mb-loop-girar 14.000s linear infinite');
    expect(both.style['--mb-an-titulo-loop']).toBe('900ms');
    const still = motionOf(cta, { titulo: { ...RISE, entrance: 'nenhuma', loop: 'flutuar' } });
    expect(still.style['--mb-an-titulo']).toMatch(/^none .* mb-loop-flutuar /u);
    expect(still.style['--mb-an-titulo-loop']).toBe('100ms');
  });

  it('moves nothing when a part neither enters nor loops', () => {
    const motion = motionOf(cta, presetAnimation('cta', 'nenhuma'));
    expect(motion.moving).toBe(false);
    expect(motion.style).toEqual({});
  });

  it('delays the hero text after its label, and only there', () => {
    const lead = (section: Section) =>
      motionOf(section, { texto: RISE }).style['--mb-an-lead-wait'];
    expect(lead(hero)).toBe('220ms');
    expect(lead(cta)).toBe('100ms');
  });

  it('passes the item sequence and the hover effects as data', () => {
    const animation = presetAnimation('benefits', 'divertido');
    const page = html([animated(benefits, animation)]);
    expect(page).toContain('data-hover-itens="inclinar"');
    expect(page).toContain('--mb-an-step:100ms');
    expect(page).not.toContain('<script');
  });

  it('marks the parts that glow so the glow and a hover can add up', () => {
    const motion = motionOf(benefits, {
      titulo: { ...RISE, loop: 'brilhar' },
      itens: { ...RISE, loop: 'brilhar', hover: 'brilho', stagger: 0 },
    });
    expect(motion.hovers).toEqual({ 'data-hover-itens': 'brilho', 'data-glow': 'titulo itens' });
  });

  it('leaves out the hover that does nothing', () => {
    const motion = motionOf(hero, presetAnimation('hero', 'elegante'));
    expect(motion.hovers).toEqual({ 'data-hover-botoes': 'brilho' });
  });
});

describe('motion styles', () => {
  const blocks = (query: string) => {
    const start = styles.indexOf(query);
    return start === -1 ? '' : styles.slice(start, styles.indexOf('\n}\n', start));
  };

  it('plays entrances and loops only when the visitor allows motion', () => {
    const allowed = blocks('@media (prefers-reduced-motion: no-preference) {');
    expect(allowed).toContain('animation: var(--mb-run, none)');
    expect(allowed).toContain("[data-reveal='wait']");
    expect(styles.split('animation: var(--mb-run')).toHaveLength(2);
  });

  it('moves on hover only when the visitor allows motion', () => {
    const hover = blocks('@media (prefers-reduced-motion: no-preference) and (hover: hover) {');
    expect(hover).toContain('translateY(-6px)');
    expect(hover).toContain('var(--mb-follow, none)');
    expect(styles.split('var(--mb-follow')).toHaveLength(2);
  });

  const propertiesOf = (from: string, to?: string) =>
    [
      ...new Set(
        styles
          .slice(styles.indexOf(from), to ? styles.indexOf(to) : styles.length)
          .split('\n')
          .map((line) => line.trim())
          .filter((line) => line.endsWith(';'))
          .map((line) => line.slice(0, line.indexOf(':'))),
      ),
    ].toSorted((a, b) => a.localeCompare(b));

  it('enters with transform, opacity, filter and clip-path only', () => {
    expect(propertiesOf('@keyframes mb-in-surgir', '@keyframes mb-loop-flutuar')).toEqual([
      'clip-path',
      'filter',
      'opacity',
      'transform',
    ]);
  });

  it('loops without transform or filter, so a hover on the same part still shows', () => {
    expect(propertiesOf('@keyframes mb-loop-flutuar')).toEqual([
      '--mb-glow',
      '--mb-glow-sat',
      'opacity',
      'rotate',
      'scale',
      'translate',
    ]);
    const hover = blocks('@media (hover: hover) {');
    expect(hover).toContain('brightness(calc(var(--mb-glow, 1) * 1.14))');
    expect(hover).toContain("[data-hover-itens='contorno']");
  });

  it('shows every part when printing', () => {
    expect(blocks('@media print {')).toContain('animation: none !important');
  });
});
