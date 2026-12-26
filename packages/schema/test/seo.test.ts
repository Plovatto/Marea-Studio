import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { isKnownVersion, isNewer, migrate } from '../migrations/index.ts';
import { LIMITS, SITE_VERSION, siteSchema } from '../src/index.ts';

const withMeta = (meta: Record<string, unknown>) =>
  siteSchema.safeParse({ ...structuredClone(example), meta: { ...example.meta, ...meta } });

const KEY = 'sites/0190a1b2-0000-7000-8000-000000000000/img/abcdefghij.jpg';

describe('page title and description', () => {
  it('keeps the title between 1 and 70 characters', () => {
    expect(LIMITS.metaTitle).toBe(70);
    expect(withMeta({ title: 'a'.repeat(70) }).success).toBe(true);
    expect(withMeta({ title: 'a'.repeat(71) }).success).toBe(false);
    expect(withMeta({ title: '' }).success).toBe(false);
    expect(withMeta({ title: '   ' }).success).toBe(false);
  });

  it('keeps the description between 0 and 160 characters', () => {
    expect(LIMITS.metaDescription).toBe(160);
    expect(withMeta({ description: '' }).success).toBe(true);
    expect(withMeta({ description: 'b'.repeat(160) }).success).toBe(true);
    expect(withMeta({ description: 'b'.repeat(161) }).success).toBe(false);
  });

  it('counts emoji and accents as one character each', () => {
    expect(withMeta({ title: '😀'.repeat(70) }).success).toBe(true);
    expect(withMeta({ title: '😀'.repeat(71) }).success).toBe(false);
    expect(withMeta({ description: 'é'.repeat(160) }).success).toBe(true);
    expect(withMeta({ description: 'e\u0301'.repeat(160) }).success).toBe(true);
    expect(withMeta({ description: 'e\u0301'.repeat(161) }).success).toBe(false);
  });

  it('trims and normalizes the text it keeps', () => {
    const result = withMeta({ title: '  Cafe\u0301  ' });

    expect(result.success && result.data.meta.title).toBe('Café');
  });

  it('accepts right to left and Asian text', () => {
    expect(withMeta({ title: 'مرحبا بالعالم', description: 'こんにちは世界' }).success).toBe(true);
    expect(withMeta({ title: 'שלום עולם' }).success).toBe(true);
  });

  it.each(['title', 'description'])('refuses line breaks and control characters in %s', (key) => {
    expect(withMeta({ [key]: 'a\nb' }).success).toBe(false);
    expect(withMeta({ [key]: 'a\u0000b' }).success).toBe(false);
    expect(withMeta({ [key]: 'a\u2028b' }).success).toBe(false);
  });

  it.each(['title', 'description'])('refuses a non-text %s', (key) => {
    expect(withMeta({ [key]: 7 }).success).toBe(false);
    expect(withMeta({ [key]: null }).success).toBe(false);
  });
});

describe('noindex and share image', () => {
  it('reads a site without noindex as indexable', () => {
    const result = withMeta({});

    expect(result.success && result.data.meta.noindex).toBeUndefined();
  });

  it('accepts only a boolean noindex', () => {
    expect(withMeta({ noindex: true }).success).toBe(true);
    expect(withMeta({ noindex: false }).success).toBe(true);
    expect(withMeta({ noindex: 'true' }).success).toBe(false);
    expect(withMeta({ noindex: 1 }).success).toBe(false);
    expect(withMeta({ noindex: null }).success).toBe(false);
  });

  it('refuses unknown fields in the meta block', () => {
    expect(withMeta({ robots: 'noindex' }).success).toBe(false);
    expect(withMeta({ canonical: 'https://example.com/' }).success).toBe(false);
  });

  it('takes the share image only as an uploaded image key', () => {
    expect(withMeta({ ogImage: KEY }).success).toBe(true);
    expect(withMeta({ ogImage: 'https://example.com/a.png' }).success).toBe(false);
    expect(withMeta({ ogImage: KEY.replace('.jpg', '.svg') }).success).toBe(false);
    expect(withMeta({ ogImage: `${KEY}?x=1` }).success).toBe(false);
    expect(withMeta({ ogImage: '' }).success).toBe(false);
  });
});

describe('schema version 6', () => {
  const v5 = { ...structuredClone(example), schemaVersion: 5 };

  it('moves a version 5 site to the current version without touching anything else', () => {
    const migrated = migrate(v5);

    expect(SITE_VERSION).toBe(6);
    expect(migrated.schemaVersion).toBe(SITE_VERSION);
    expect(migrated).toEqual({ ...v5, schemaVersion: SITE_VERSION });
    expect(migrated.meta.noindex).toBeUndefined();
  });

  it('keeps noindex and the share image through a save and a read', () => {
    const site = siteSchema.parse({
      ...structuredClone(example),
      meta: { ...example.meta, noindex: true, ogImage: KEY },
    });

    expect(migrate(JSON.parse(JSON.stringify(site))).meta).toMatchObject({
      noindex: true,
      ogImage: KEY,
    });
  });

  it('refuses noindex on an old body that is invalid', () => {
    expect(() => migrate({ ...v5, meta: { ...v5.meta, noindex: 'yes' } })).toThrow();
  });

  it('knows which versions it reads and which are newer', () => {
    expect(isKnownVersion(5)).toBe(true);
    expect(isKnownVersion(SITE_VERSION)).toBe(true);
    expect(isKnownVersion(SITE_VERSION + 1)).toBe(false);
    expect(isNewer(SITE_VERSION + 1)).toBe(true);
  });
});
