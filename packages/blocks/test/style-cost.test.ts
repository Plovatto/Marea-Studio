import { sectionSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { compileSectionStyle, newStyleBudget } from '../src/style-css.ts';
import { benefits, hero, pricing, site } from './fixtures.ts';

const COLD_BOUND_MS = 1000;

const stops = (from: string, to: string) => [
  { color: from, position: 0 },
  { color: to, position: 100 },
];

const glass = { blur: 24, saturation: 200, tint: '#808080', opacity: 15, highlight: true };

const wide = [
  { color: 'rgba(200, 30, 90, 0.4)', position: 0 },
  { color: 'rgba(20, 220, 140, 0.5)', position: 35 },
  { color: 'rgba(10, 10, 200, 0.6)', position: 70 },
  { color: 'rgba(240, 240, 240, 0.5)', position: 100 },
];

const gradient = (count: number) =>
  [
    { type: 'linear', angle: 20, stops: wide },
    { type: 'radial', shape: 'ellipse', x: 30, y: 60, stops: wide },
    { type: 'conic', angle: 200, x: 70, y: 20, stops: wide },
  ].slice(0, count);

const extreme = {
  section: { background: gradient(3), glass, opacity: 80 },
  background: { background: gradient(3), opacity: 10 },
  card: { background: gradient(3), glass, opacity: 50 },
  button: { background: gradient(3), glass, opacity: 50 },
  title: { background: gradient(3), glass, opacity: 50 },
};

const cases = {
  'a gradient with a translucent glass card': {
    section: { background: [{ type: 'linear', angle: 90, stops: stops('#FF8800', '#0044FF') }] },
    card: { glass: { ...glass, opacity: 20 } },
  },
  'a translucent title': {
    title: { glass: { ...glass, opacity: 15 }, opacity: 40 },
    section: { background: [{ type: 'linear', angle: 45, stops: stops('#222222', '#DDDDDD') }] },
  },
  'every target with three gradients, glass and low opacity': extreme,
};

const compileOnce = (base: typeof hero | typeof pricing | typeof benefits, style: object) => {
  const section = sectionSchema.parse({ ...base, style });
  const started = performance.now();
  const result = compileSectionStyle(section, site.theme, newStyleBudget());
  return { elapsed: performance.now() - started, rules: result.rules.length };
};

describe('cost of compiling one section', () => {
  it.each(Object.entries(cases))('stays short for %s', (_name, style) => {
    for (const base of [hero, benefits, pricing]) {
      const { elapsed, rules } = compileOnce(base, style);
      expect(rules).toBeGreaterThan(0);
      expect(elapsed, base.type).toBeLessThan(COLD_BOUND_MS);
    }
  });

  it('answers the same section again from memory', () => {
    const section = sectionSchema.parse({ ...pricing, style: extreme });
    compileSectionStyle(section, site.theme, newStyleBudget());
    const started = performance.now();
    for (let round = 0; round < 50; round += 1) {
      compileSectionStyle(section, site.theme, newStyleBudget());
    }
    expect(performance.now() - started).toBeLessThan(50);
  });
});
