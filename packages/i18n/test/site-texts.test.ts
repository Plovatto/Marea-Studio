import { LANGUAGES } from '@marea/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogs from '../src/catalogs';
import { siteMessagesOf } from '../src/site-messages';
import { createSiteTranslator, provideSiteMessages, SITE_CATALOG_KEYS } from '../src/site-texts';

const own = createSiteTranslator('subscribe');
const shared = createSiteTranslator('blocks');

describe('site texts', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('refuses to translate before the texts of the language are provided', async () => {
    const fresh = await import('../src/site-texts');

    expect(() => fresh.createSiteTranslator('blocks')('ja', 'notice.accept')).toThrow(
      'site texts not provided for ja',
    );
  });

  it('translates only the languages that were provided', () => {
    provideSiteMessages('en', siteMessagesOf('en'));

    expect(shared('en', 'notice.accept')).toBe(catalogs.blocks.messages.en['notice.accept']);
    expect(() => shared('de', 'notice.accept')).toThrow('site texts not provided for de');
  });

  it('fills the placeholders literally', () => {
    provideSiteMessages('en', siteMessagesOf('en'));

    expect(shared('en', 'cards.of', { position: '$&', total: 3 })).toContain('$&');
  });

  it('gives each catalog its own messages', () => {
    provideSiteMessages('en', siteMessagesOf('en'));

    expect(own('en', 'title', { plan: 'Pro' })).toBe('Subscribe to Pro');
    expect(shared('en', 'notice.accept')).toBe(catalogs.blocks.messages.en['notice.accept']);
  });
});

describe.each(LANGUAGES)('site messages of %s', (locale) => {
  const messages = siteMessagesOf(locale);

  it('holds the same catalogs, in the same order, for every language', () => {
    expect(Object.keys(messages)).toEqual([...SITE_CATALOG_KEYS]);
  });

  it.each(SITE_CATALOG_KEYS)('is the whole %s catalog of the language', (key) => {
    expect(messages[key]).toEqual(catalogs[key].messages[locale]);
    expect(Object.keys(messages[key])).toEqual(Object.keys(catalogs[key].messages['pt-BR']));
  });
});
