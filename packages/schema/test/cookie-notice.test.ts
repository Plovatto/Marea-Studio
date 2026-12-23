import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  collectFields,
  isPrivacyUrl,
  isSiteWideApp,
  languagePage,
  siteSchema,
  type CookieNoticeConfig,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const config = (patch: Partial<CookieNoticeConfig> = {}): CookieNoticeConfig => ({
  position: 'bar',
  privacyUrl: 'https://example.com/privacy',
  ...patch,
});

const withNotice = (patch: Record<string, unknown> = {}, enabled = true) => ({
  ...base,
  apps: { cookie_notice: { enabled, config: { ...config(), ...patch } } },
});

describe('cookie notice app in the site', () => {
  it('is a site-wide app, not hosted by a section', () => {
    expect(isSiteWideApp('cookie_notice')).toBe(true);
  });

  it('accepts it on, and off with the config kept', () => {
    expect(siteSchema.safeParse(withNotice()).success).toBe(true);
    expect(siteSchema.safeParse(withNotice({}, false)).success).toBe(true);
  });

  it.each(['bar', 'corner'])('accepts the position %s', (position) => {
    expect(siteSchema.safeParse(withNotice({ position })).success).toBe(true);
  });

  it('accepts no privacy link', () => {
    expect(siteSchema.safeParse(withNotice({ privacyUrl: '' })).success).toBe(true);
  });

  it.each([
    ['position outside the set', { position: 'top' }],
    ['position missing', { position: undefined }],
    ['unknown field', { text: 'Hello' }],
    ['link as a number', { privacyUrl: 5 }],
    ['link too long', { privacyUrl: `https://example.com/${'a'.repeat(190)}` }],
    ['http link', { privacyUrl: 'http://example.com/privacy' }],
    ['javascript link', { privacyUrl: 'javascript:alert(1)' }],
    ['data link', { privacyUrl: 'data:text/html,hello' }],
    ['link without a scheme', { privacyUrl: 'example.com/privacy' }],
    ['link with a user and password', { privacyUrl: 'https://user:pass@example.com/' }],
    ['link with only a user', { privacyUrl: 'https://user@example.com/' }],
    ['link with a space', { privacyUrl: 'https://example.com/a b' }],
    ['link with a line break', { privacyUrl: 'https://example.com/a\nb' }],
    ['link with a quote', { privacyUrl: 'https://example.com/"onmouseover=1' }],
    ['link with angle brackets', { privacyUrl: 'https://example.com/<b>' }],
    ['link with a backslash', { privacyUrl: String.raw`https://example.com\evil.com` }],
    ['link with an invisible mark', { privacyUrl: 'https://exam\u200Bple.com/' }],
    ['host without a dot', { privacyUrl: 'https://localhost/privacy' }],
    ['upper case scheme', { privacyUrl: 'HTTPS://example.com/privacy' }],
  ])('refuses %s', (_name, patch) => {
    expect(siteSchema.safeParse(withNotice(patch)).success).toBe(false);
  });

  it('refuses a missing config and an entry without enabled', () => {
    const accepted = (apps: unknown) => siteSchema.safeParse({ ...base, apps }).success;

    expect(accepted({ cookie_notice: { enabled: true } })).toBe(false);
    expect(accepted({ cookie_notice: { config: config() } })).toBe(false);
  });
});

describe('isPrivacyUrl', () => {
  it('accepts empty and a plain https address with a path, port or query', () => {
    expect(isPrivacyUrl('')).toBe(true);
    expect(isPrivacyUrl('https://example.com')).toBe(true);
    expect(isPrivacyUrl('https://example.com:8443/privacy?lang=pt#top')).toBe(true);
    expect(isPrivacyUrl('https://sub.example.com.br/politica-de-privacidade')).toBe(true);
  });

  it('refuses anything else', () => {
    expect(isPrivacyUrl('ftp://example.com')).toBe(false);
    expect(isPrivacyUrl('//example.com')).toBe(false);
    expect(isPrivacyUrl('https://')).toBe(false);
    expect(isPrivacyUrl(' https://example.com')).toBe(false);
  });
});

describe('browsers without URL.parse', () => {
  const original = Object.getOwnPropertyDescriptor(URL, 'parse');

  beforeEach(() => {
    Object.defineProperty(URL, 'parse', { value: undefined, configurable: true, writable: true });
  });

  afterEach(() => {
    if (original) Object.defineProperty(URL, 'parse', original);
  });

  it('checks the privacy address without throwing', () => {
    expect(isPrivacyUrl('https://example.com/privacy')).toBe(true);
    expect(isPrivacyUrl('http://example.com')).toBe(false);
    expect(isPrivacyUrl('https://exa mple.com')).toBe(false);
    expect(isPrivacyUrl('https://')).toBe(false);
  });

  it('checks social links in the site without throwing', () => {
    const social = (url: string) => ({
      ...base,
      nav: { ...base.nav, social: [{ network: 'instagram', url }] },
    });

    expect(siteSchema.safeParse(social('https://instagram.com/a')).success).toBe(true);
    expect(siteSchema.safeParse(social('javascript:alert(1)')).success).toBe(false);
  });
});

describe('cookie notice and translation', () => {
  it('collects no field for translation, the text comes from the catalog', () => {
    const fields = collectFields(siteSchema.parse(withNotice()), []);

    expect(fields.some((field) => field.id.includes('cookie_notice'))).toBe(false);
  });

  it('keeps the app and its link in a language page', () => {
    const site = siteSchema.parse(withNotice());
    const page = languagePage(site, 'en');

    expect(page.apps.cookie_notice).toEqual(site.apps.cookie_notice);
  });
});
