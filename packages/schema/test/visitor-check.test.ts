import { describe, expect, it } from 'vitest';
import {
  checkFramePath,
  checkFrameUrl,
  isCheckSiteId,
  readCheckMessage,
  readCheckFrameQuery,
  siteNeedsVisitorCheck,
  type Apps,
  type PlansConfig,
} from '../src/index.ts';

const SITE = '01890000-0000-7000-8000-000000000001';

describe('visitor check messages', () => {
  it.each([
    { type: 'marea.check', token: 't'.repeat(2048), siteId: SITE },
    { type: 'marea.check.reset' },
    { type: 'marea.check.error', code: 'script' },
    { type: 'marea.check.error', code: 'failed' },
    { type: 'marea.check.error', code: 'timeout' },
  ])('accepts %j', (message) => {
    expect(readCheckMessage(message)).toEqual(message);
  });

  it.each([
    null,
    'marea.check',
    {},
    { type: 'marea.check', token: '', siteId: SITE },
    { type: 'marea.check', token: 't'.repeat(2049), siteId: SITE },
    { type: 'marea.check', token: 't', siteId: 'a b' },
    { type: 'marea.check', token: 't', siteId: SITE, extra: 1 },
    { type: 'marea.check', token: 1, siteId: SITE },
    { type: 'marea.check.reset', extra: 1 },
    { type: 'marea.check.error', code: '110200' },
    { type: 'other' },
  ])('rejects %j', (message) => {
    expect(readCheckMessage(message)).toBeUndefined();
  });
});

describe('visitor check site id', () => {
  it.each([SITE, 'a', 'A_b-9', 'x'.repeat(64)])('accepts %j', (siteId) => {
    expect(isCheckSiteId(siteId)).toBe(true);
  });

  it.each(['', 'a b', 'x'.repeat(65), 'a/b', 1, null, undefined])('rejects %j', (siteId) => {
    expect(isCheckSiteId(siteId)).toBe(false);
  });
});

describe('visitor check frame address', () => {
  it('builds the path and the url with the origin of the page', () => {
    expect(checkFramePath(SITE)).toBe(`/verificar/${SITE}`);
    const url = checkFrameUrl(`https://studio.test${checkFramePath(SITE)}`, {
      origin: 'https://loja.plovatto.dev',
      lang: 'pt-BR',
      theme: 'dark',
    });
    expect(url).toBe(
      `https://studio.test/verificar/${SITE}?origin=https%3A%2F%2Floja.plovatto.dev&lang=pt-BR&theme=dark`,
    );
  });

  const query = (search: string) => readCheckFrameQuery(new URLSearchParams(search));

  it('falls back to English and the automatic theme for unknown values', () => {
    expect(query('origin=https%3A%2F%2Fa.test&lang=xx&theme=blue')).toEqual({
      origin: 'https://a.test',
      lang: 'en',
      theme: 'auto',
    });
  });

  it.each([
    ['no origin', ''],
    ['an oversized origin', `origin=${'a'.repeat(301)}`],
    ['a repeated origin', 'origin=https%3A%2F%2Fa.test&origin=https%3A%2F%2Fb.test'],
    ['a repeated language', 'origin=a&lang=en&lang=pt-BR'],
    ['an unknown parameter', 'origin=a&x=1'],
  ])('refuses %s', (_label, search) => {
    expect(query(search)).toBeUndefined();
  });
});

describe('sites that need the visitor check', () => {
  const config: PlansConfig = {
    sectionId: 'plans0001',
    billing: { cycle: 'mensal', annualDiscount: 0 },
    trial: { on: false },
    rules: { reminder: true, selfCancel: true, planChange: true },
  };
  const withPlans = (enabled: boolean): Apps => ({ plans: { enabled, config } });

  it('is false without the plans app and when it is off', () => {
    expect(siteNeedsVisitorCheck({})).toBe(false);
    expect(siteNeedsVisitorCheck(withPlans(false))).toBe(false);
  });

  it('is true when the plans app is on', () => {
    expect(siteNeedsVisitorCheck(withPlans(true))).toBe(true);
  });

  it('follows the contact form app the same way', () => {
    const contact = (enabled: boolean): Apps => ({
      contact_form: { enabled, config: { sectionId: 'contactsec1', notify: true } },
    });

    expect(siteNeedsVisitorCheck(contact(false))).toBe(false);
    expect(siteNeedsVisitorCheck(contact(true))).toBe(true);
  });

  it('follows the statistics app, which only needs the page to know the studio address', () => {
    const statistics = (enabled: boolean): Apps => ({ statistics: { enabled, config: {} } });

    expect(siteNeedsVisitorCheck(statistics(false))).toBe(false);
    expect(siteNeedsVisitorCheck(statistics(true))).toBe(true);
  });
});
