import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import { setMetaText, setNoindex, setShareImage } from './seo-ops.ts';

const site = defaultSite('Loja', 'en');
const KEY = 'sites/site-1/img/abcdefghij.jpg';

describe('setMetaText', () => {
  it('sets the title and the description', () => {
    const next = setMetaText(setMetaText(site, 'title', 'Nova loja'), 'description', 'Doces');

    expect(next.meta).toMatchObject({ title: 'Nova loja', description: 'Doces' });
  });

  it('trims, composes accents and counts emoji as one character', () => {
    expect(setMetaText(site, 'title', '  Cafe\u0301  ').meta.title).toBe('Café');
    expect(setMetaText(site, 'title', '😀'.repeat(LIMITS.metaTitle)).meta.title).toBe(
      '😀'.repeat(LIMITS.metaTitle),
    );
  });

  it('turns line breaks into spaces', () => {
    expect(setMetaText(site, 'description', 'a\nb').meta.description).toBe('a b');
  });

  it('returns the same site for an invalid or unchanged value', () => {
    expect(setMetaText(site, 'title', '')).toBe(site);
    expect(setMetaText(site, 'title', 'x'.repeat(LIMITS.metaTitle + 1))).toBe(site);
    expect(setMetaText(site, 'description', 'x'.repeat(LIMITS.metaDescription + 1))).toBe(site);
    expect(setMetaText(site, 'title', site.meta.title)).toBe(site);
  });
});

describe('setNoindex', () => {
  it('turns noindex on and removes the key when it is turned off', () => {
    const on = setNoindex(site, true);

    expect(on.meta.noindex).toBe(true);
    expect('noindex' in setNoindex(on, false).meta).toBe(false);
    expect(setNoindex(site, false)).toBe(site);
  });
});

describe('setShareImage', () => {
  it('sets, replaces and removes the share image', () => {
    const set = setShareImage(site, KEY);

    expect(set.meta.ogImage).toBe(KEY);
    expect(setShareImage(set, KEY.replace('abcdefghij', 'klmnopqrst')).meta.ogImage).toBe(
      'sites/site-1/img/klmnopqrst.jpg',
    );
    expect('ogImage' in setShareImage(set, undefined).meta).toBe(false);
  });

  it('refuses a value that is not an uploaded image key', () => {
    expect(setShareImage(site, 'https://example.com/a.png')).toBe(site);
    expect(setShareImage(site, '../img/abcdefghij.jpg')).toBe(site);
  });
});
