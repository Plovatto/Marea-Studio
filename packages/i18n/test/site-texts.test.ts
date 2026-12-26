import { LANGUAGES } from '@marea/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as catalogs from '../src/catalogs';
import { siteMessagesOf } from '../src/site-messages';
import {
  createSiteTranslator,
  parseSiteMessages,
  provideSiteMessages,
  SITE_CATALOG_KEYS,
} from '../src/site-texts';

const own = createSiteTranslator('subscribe');
const shared = createSiteTranslator('blocks');

describe('site texts', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('shows the key, never a blank, when nothing was provided for the language', async () => {
    const fresh = await import('../src/site-texts');

    expect(fresh.createSiteTranslator('blocks')('ja', 'notice.accept')).toBe('notice.accept');
  });

  it('falls back to the default language for a language that was not provided', async () => {
    const fresh = await import('../src/site-texts');
    fresh.provideSiteMessages('pt-BR', siteMessagesOf('pt-BR'));
    fresh.provideSiteMessages('en', siteMessagesOf('en'));

    const translate = fresh.createSiteTranslator('blocks');

    expect(translate('en', 'notice.accept')).toBe(catalogs.blocks.messages.en['notice.accept']);
    expect(translate('de', 'notice.accept')).toBe(
      catalogs.blocks.messages['pt-BR']['notice.accept'],
    );
  });

  it('falls back to the default language for a key the provided language lacks', async () => {
    const fresh = await import('../src/site-texts');
    const english = siteMessagesOf('en');
    fresh.provideSiteMessages('pt-BR', siteMessagesOf('pt-BR'));
    fresh.provideSiteMessages('en', {
      ...english,
      blocks: { ...english.blocks, 'notice.accept': undefined as never },
    });

    expect(fresh.createSiteTranslator('blocks')('en', 'notice.accept')).toBe(
      catalogs.blocks.messages['pt-BR']['notice.accept'],
    );
  });

  it('reports a missing text once, with ids only, and never a found one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fresh = await import('../src/site-texts');
    fresh.provideSiteMessages('en', siteMessagesOf('en'));
    const translate = fresh.createSiteTranslator('blocks');

    translate('en', 'notice.accept');
    expect(warn).not.toHaveBeenCalled();
    translate('de', 'notice.accept');
    translate('de', 'notice.accept');

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('site text missing: de:blocks.notice.accept');
    warn.mockRestore();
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

describe('parseSiteMessages', () => {
  const valid = siteMessagesOf('en');

  it('accepts what the Worker writes', () => {
    expect(parseSiteMessages(JSON.stringify(valid))).toEqual(valid);
  });

  it.each([
    ['text that is not JSON', '{'],
    ['null', 'null'],
    ['a list', '[]'],
    ['a text', '"x"'],
    ['an object without catalogs', '{}'],
    ['a catalog that is not an object', JSON.stringify({ ...valid, subscribe: 'x' })],
    ['a catalog that is a list', JSON.stringify({ ...valid, blocks: [] })],
    ['a catalog with a message that is not text', JSON.stringify({ ...valid, blocks: { a: 1 } })],
    ['a missing catalog', JSON.stringify({ ...valid, contactSend: undefined })],
  ])('refuses %s', (_name, json) => {
    expect(parseSiteMessages(json)).toBeUndefined();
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
