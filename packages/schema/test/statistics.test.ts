import { describe, expect, it } from 'vitest';
import {
  isStatisticsButtonId,
  statisticsButtonIdSchema,
  statisticsConfigSchema,
  statisticsRange,
  statisticsRequestSchema,
} from '../src/index.ts';

describe('statistics request', () => {
  it.each([
    [{ kind: 'visit' }],
    [{ kind: 'click', button: 'nav' }],
    [{ kind: 'click', button: 'hero000001.cta' }],
    [{ kind: 'click', button: 'hero000001.cta2' }],
    [{ kind: 'click', button: 'cta0000001.button' }],
  ])('accepts %j', (request) => {
    expect(statisticsRequestSchema.safeParse(request).success).toBe(true);
  });

  it.each([
    ['an unknown kind', { kind: 'scroll' }],
    ['no kind', {}],
    ['a visit with a button', { kind: 'visit', button: 'nav' }],
    ['a click with no button', { kind: 'click' }],
    ['a visitor id', { kind: 'visit', visitor: 'abc' }],
    ['a button that is not text', { kind: 'click', button: 3 }],
    ['an empty button', { kind: 'click', button: '' }],
    ['a button with a slot that does not exist', { kind: 'click', button: 'hero000001.link' }],
    ['a button with a short section id', { kind: 'click', button: 'hero.cta' }],
    ['a button with capitals', { kind: 'click', button: 'HERO000001.cta' }],
    ['a button with something after it', { kind: 'click', button: 'nav\n' }],
    ['a button with a long section id', { kind: 'click', button: `${'a'.repeat(25)}.cta` }],
    ['text instead of an object', 'visit'],
    ['nothing', null],
  ])('refuses %s', (_name, request) => {
    expect(statisticsRequestSchema.safeParse(request).success).toBe(false);
  });

  it('keeps the button id inside the 40 characters the table allows', () => {
    const longest = `${'a'.repeat(24)}.button`;

    expect(statisticsButtonIdSchema.safeParse(longest).success).toBe(true);
    expect(longest.length).toBeLessThanOrEqual(40);
  });
});

describe('statistics button id without Zod', () => {
  it.each(['nav', 'abcdefghij.cta', 'abcdefghij.cta2', `${'a'.repeat(24)}.button`])(
    'accepts %j like the schema',
    (button) => {
      expect(isStatisticsButtonId(button)).toBe(true);
      expect(statisticsButtonIdSchema.safeParse(button).success).toBe(true);
    },
  );

  it.each(['', 'nav\n', 'HERO000001.cta', `${'a'.repeat(25)}.cta`, 'abc.cta', 1, null, undefined])(
    'refuses %j like the schema',
    (button) => {
      expect(isStatisticsButtonId(button)).toBe(false);
      expect(statisticsButtonIdSchema.safeParse(button).success).toBe(false);
    },
  );
});

describe('statistics settings and period', () => {
  it('has no setting and refuses an unknown one', () => {
    expect(statisticsConfigSchema.safeParse({}).success).toBe(true);
    expect(statisticsConfigSchema.safeParse({ ip: true }).success).toBe(false);
  });

  it.each([
    ['7', 7],
    ['30', 30],
    ['90', 90],
    [null, 30],
    ['15', 30],
    ['', 30],
    ['7 ', 30],
    ['abc', 30],
  ])('reads the period %j as %j', (raw, expected) => {
    expect(statisticsRange(raw)).toBe(expected);
  });
});
