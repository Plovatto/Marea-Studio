import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { isKnownVersion, migrate } from '../migrations/index.ts';
import {
  GOALS,
  publishedSite,
  MAX_GOALS,
  SITE_VERSION,
  siteSchema,
  toggleGoal,
  VIBES,
  type Goal,
} from '../src/index.ts';

const parsed = (meta: Record<string, unknown>) =>
  siteSchema.safeParse({ ...structuredClone(example), meta: { ...example.meta, ...meta } });

describe('goals and vibe of a site', () => {
  it('lists the closed sets of the decision', () => {
    expect(GOALS).toEqual([
      'sell',
      'capture_leads',
      'book',
      'portfolio',
      'inform',
      'event',
      'other',
    ]);
    expect(VIBES).toEqual(['warm', 'trustworthy', 'creative', 'premium', 'natural']);
    expect(MAX_GOALS).toBe(2);
  });

  it('leaves a site without the fields as it is', () => {
    const site = siteSchema.parse(structuredClone(example));

    expect(site.meta.goals).toBeUndefined();
    expect(site.meta.vibe).toBeUndefined();
    expect(site).toEqual(example);
  });

  it.each([
    { goals: [] },
    { goals: ['sell'] },
    { goals: ['sell', 'other'] },
    { goals: ['event', 'capture_leads'] },
  ])('accepts the goals $goals', ({ goals }) => {
    expect(parsed({ goals }).success).toBe(true);
  });

  it.each(VIBES)('accepts the vibe %s', (vibe) => {
    const result = parsed({ vibe });

    expect(result.success && result.data.meta.vibe).toBe(vibe);
  });

  it.each([
    ['an unknown goal', { goals: ['grow'] }],
    ['three goals', { goals: ['sell', 'book', 'event'] }],
    ['a repeated goal', { goals: ['sell', 'sell'] }],
    ['a goal in free text', { goals: ['sell my cakes'] }],
    ['goals that are not a list', { goals: 'sell' }],
    ['a goal of the wrong case', { goals: ['Sell'] }],
    ['a vibe outside the list', { vibe: 'dusk' }],
    ['a vibe in free text', { vibe: 'warm and cozy' }],
    ['a vibe that is a list', { vibe: ['warm'] }],
    ['an empty vibe', { vibe: '' }],
    ['an unknown meta field', { mood: 'warm' }],
  ])('refuses %s', (_case, meta) => {
    expect(parsed(meta).success).toBe(false);
  });
});

describe('toggling goals', () => {
  it('adds, removes and keeps the order', () => {
    expect(toggleGoal([], 'sell')).toEqual(['sell']);
    expect(toggleGoal(['sell'], 'book')).toEqual(['sell', 'book']);
    expect(toggleGoal(['sell', 'book'], 'sell')).toEqual(['book']);
  });

  it('refuses a third goal without changing the list', () => {
    const goals: Goal[] = ['sell', 'book'];

    expect(toggleGoal(goals, 'event')).toEqual(['sell', 'book']);
    expect(toggleGoal(goals, 'event')).not.toBe(goals);
  });
});

describe('schema version 3', () => {
  const v2 = { ...structuredClone(example), schemaVersion: 2 };

  it('moves a version 2 site to the current version without touching anything else', () => {
    const migrated = migrate(v2);

    expect(migrated.schemaVersion).toBe(SITE_VERSION);
    expect(migrated).toEqual({ ...v2, schemaVersion: SITE_VERSION });
  });

  it('moves a version 1 site through both steps', () => {
    expect(migrate({ ...v2, schemaVersion: 1 }).schemaVersion).toBe(SITE_VERSION);
  });

  it('keeps goals and vibe through a save and a read', () => {
    const site = siteSchema.parse({
      ...structuredClone(example),
      meta: { ...example.meta, goals: ['book', 'inform'], vibe: 'natural' },
    });

    expect(migrate(JSON.parse(JSON.stringify(site))).meta).toMatchObject({
      goals: ['book', 'inform'],
      vibe: 'natural',
    });
  });

  it('refuses goals on a version 2 body that is invalid', () => {
    expect(() => migrate({ ...v2, meta: { ...v2.meta, goals: ['a', 'b', 'c'] } })).toThrow();
  });

  it('knows the versions it can read', () => {
    expect(isKnownVersion(1)).toBe(true);
    expect(isKnownVersion(2)).toBe(true);
    expect(isKnownVersion(SITE_VERSION)).toBe(true);
    expect(isKnownVersion(SITE_VERSION + 1)).toBe(false);
  });
});

describe('public JSON', () => {
  const chosen = siteSchema.parse({
    ...structuredClone(example),
    meta: { ...example.meta, goals: ['sell', 'book'], vibe: 'premium' },
  });

  it('leaves goals and vibe out and keeps the rest of the page', () => {
    const published = publishedSite(chosen);

    expect(published.meta).toEqual(example.meta);
    expect(published.theme).toEqual(chosen.theme);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('does not touch the draft it was made from', () => {
    publishedSite(chosen);

    expect(chosen.meta).toMatchObject({ goals: ['sell', 'book'], vibe: 'premium' });
  });
});
