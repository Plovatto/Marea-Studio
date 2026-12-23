import {
  siteSchema,
  type CookieNoticeConfig,
  type CouponConfig,
  type Site,
  type WhatsappConfig,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../schema/examples/basic-site.json' with { type: 'json' };
import {
  disableApp,
  enableApp,
  enableSiteWide,
  releaseAppSection,
  setSiteWideConfig,
  setTranslationText,
} from '../src/index.ts';

const base = siteSchema.parse(example);
const texts = { label: 'Fale conosco', message: 'Olá! Vim pelo site.' };
const section = base.sections[0];
if (!section) throw new Error('fixture');

const on = (): Site => enableSiteWide(base, 'whatsapp', texts);

const settings = (patch: Partial<WhatsappConfig> = {}): WhatsappConfig => ({
  phone: '5511912345678',
  label: 'Fale conosco',
  message: 'Olá!',
  position: 'left',
  ...patch,
});

describe('enableSiteWide', () => {
  it('turns the app on with the given texts, no number and the button on the right', () => {
    const site = on();

    expect(site.apps.whatsapp).toEqual({
      enabled: true,
      config: {
        phone: '',
        label: 'Fale conosco',
        message: 'Olá! Vim pelo site.',
        position: 'right',
      },
    });
    expect(site.sections).toBe(base.sections);
    expect(siteSchema.safeParse(site).success).toBe(true);
  });

  it('returns the same site when it is already on', () => {
    const site = on();

    expect(enableSiteWide(site, 'whatsapp', texts)).toBe(site);
  });

  it('turns a disabled entry back on and keeps its settings', () => {
    const configured = setSiteWideConfig(on(), 'whatsapp', settings());
    const off = disableApp(configured, 'whatsapp');
    const again = enableSiteWide(off, 'whatsapp', { label: 'Other', message: '' });

    expect(off.apps.whatsapp?.enabled).toBe(false);
    expect(again.apps.whatsapp).toEqual({ enabled: true, config: settings() });
  });

  it('refuses default texts the schema does not accept', () => {
    expect(enableSiteWide(base, 'whatsapp', { label: '', message: '' })).toBe(base);
    expect(enableSiteWide(base, 'whatsapp', { label: 'x'.repeat(41), message: '' })).toBe(base);
    expect(enableSiteWide(base, 'whatsapp', { label: 'ok', message: 'y'.repeat(301) })).toBe(base);
  });

  it('is not what enableApp does for an app without a section', () => {
    expect(enableApp(base, 'whatsapp', section)).toBe(base);
  });
});

describe('disableApp for the site-wide app', () => {
  it('does nothing when it was never on, then turns it off and keeps the config', () => {
    expect(disableApp(base, 'whatsapp')).toBe(base);
    const site = on();
    const off = disableApp(site, 'whatsapp');

    expect(off.apps.whatsapp).toEqual({ enabled: false, config: site.apps.whatsapp?.config });
    expect(disableApp(off, 'whatsapp')).toBe(off);
  });

  it('survives the release of a section, which has no host to lose', () => {
    const site = on();

    expect(releaseAppSection(site, section.id)).toBe(site);
  });
});

describe('setSiteWideConfig', () => {
  it('saves valid settings through the schema', () => {
    const next = setSiteWideConfig(on(), 'whatsapp', settings());

    expect(next.apps.whatsapp?.config).toEqual(settings());
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('accepts an empty number (not set yet) and an empty message', () => {
    const next = setSiteWideConfig(on(), 'whatsapp', settings({ phone: '', message: '' }));

    expect(next.apps.whatsapp?.config.phone).toBe('');
  });

  it('returns the same site when nothing changes', () => {
    const site = setSiteWideConfig(on(), 'whatsapp', settings());

    expect(setSiteWideConfig(site, 'whatsapp', settings())).toBe(site);
  });

  it('refuses an app that is off or missing', () => {
    expect(setSiteWideConfig(base, 'whatsapp', settings())).toBe(base);
    const off = disableApp(on(), 'whatsapp');

    expect(setSiteWideConfig(off, 'whatsapp', settings())).toBe(off);
  });

  it.each([
    ['too short', '1234567'],
    ['too long', '1234567890123456'],
    ['leading zero', '0123456789'],
    ['plus sign', '+5511912345678'],
    ['spaces', '55 11 91234 5678'],
    ['letters', '55119123abcd'],
  ])('refuses a number that is %s', (_name, phone) => {
    const site = on();

    expect(setSiteWideConfig(site, 'whatsapp', settings({ phone }))).toBe(site);
  });

  it.each([
    ['an empty label', { label: '' }],
    ['a label over the limit', { label: 'x'.repeat(41) }],
    ['a message over the limit', { message: 'y'.repeat(301) }],
    ['an unknown position', { position: 'center' as unknown as 'left' }],
  ])('refuses %s', (_name, patch) => {
    const site = on();

    expect(setSiteWideConfig(site, 'whatsapp', settings(patch))).toBe(site);
  });

  it('refuses unknown fields', () => {
    const site = on();
    const extra = { ...settings(), html: '<b>x</b>' };

    expect(setSiteWideConfig(site, 'whatsapp', extra)).toBe(site);
  });

  it('accepts a number at both ends of the length range', () => {
    const shortest = setSiteWideConfig(on(), 'whatsapp', settings({ phone: '12345678' }));
    const longest = setSiteWideConfig(on(), 'whatsapp', settings({ phone: '123456789012345' }));

    expect(shortest.apps.whatsapp?.config.phone).toBe('12345678');
    expect(longest.apps.whatsapp?.config.phone).toBe('123456789012345');
  });
});

describe('translated texts of the site-wide app', () => {
  const translating = (): Site => {
    const site = enableApp(on(), 'translation', section);
    return { ...site, i18n: { ...site.i18n, enabled: [site.i18n.main], overrides: {} } };
  };
  const language = (site: Site) => site.apps.translation?.config.languages[0] ?? 'en';

  it('keeps a manual translation of the label within 40 characters', () => {
    const site = translating();
    const target = language(site);
    const id = 'apps.whatsapp.config.label';

    expect(setTranslationText(site, target, id, 'x'.repeat(41))).toBe(site);
    expect(
      setTranslationText(site, target, id, 'x'.repeat(40)).translations?.[target]?.[id]?.text,
    ).toBe('x'.repeat(40));
  });
});

describe('cookie notice as a site-wide app', () => {
  const noticeOn = (): Site => enableSiteWide(base, 'cookie_notice', texts);
  const notice = (patch: Partial<CookieNoticeConfig> = {}): CookieNoticeConfig => ({
    position: 'corner',
    privacyUrl: 'https://example.com/privacy',
    ...patch,
  });

  it('turns on as a bar with no privacy link', () => {
    expect(noticeOn().apps.cookie_notice).toEqual({
      enabled: true,
      config: { position: 'bar', privacyUrl: '' },
    });
    expect(enableApp(base, 'cookie_notice', section)).toBe(base);
  });

  it('keeps the other site-wide app untouched', () => {
    const wide = on();
    const both = enableSiteWide(wide, 'cookie_notice', texts);

    expect(both.apps.whatsapp).toBe(wide.apps.whatsapp);
    expect(both.apps.cookie_notice?.enabled).toBe(true);
  });

  it('saves a valid position and link, and returns the same site when nothing changes', () => {
    const site = noticeOn();
    const saved = setSiteWideConfig(site, 'cookie_notice', notice());

    expect(saved.apps.cookie_notice?.config).toEqual(notice());
    expect(setSiteWideConfig(saved, 'cookie_notice', notice())).toBe(saved);
  });

  it.each([
    ['http link', { privacyUrl: 'http://example.com' }],
    ['javascript link', { privacyUrl: 'javascript:alert(1)' }],
    ['link with a password', { privacyUrl: 'https://a:b@example.com/' }],
    ['position outside the set', { position: 'top' as unknown as 'bar' }],
  ])('refuses %s', (_name, patch) => {
    const site = noticeOn();

    expect(setSiteWideConfig(site, 'cookie_notice', { ...notice(), ...patch })).toBe(site);
  });

  it('refuses unknown fields and does nothing while the app is off', () => {
    const site = noticeOn();
    const off = disableApp(setSiteWideConfig(site, 'cookie_notice', notice()), 'cookie_notice');

    const extra = { ...notice(), text: 'x' };

    expect(setSiteWideConfig(site, 'cookie_notice', extra)).toBe(site);
    expect(setSiteWideConfig(off, 'cookie_notice', notice({ position: 'bar' }))).toBe(off);
    expect(enableSiteWide(off, 'cookie_notice', texts).apps.cookie_notice?.config).toEqual(
      notice(),
    );
  });
});

describe('coupon app', () => {
  const couponOn = (): Site => enableSiteWide(base, 'coupon', texts);
  const offer = (patch: Partial<CouponConfig> = {}): CouponConfig => ({
    percent: 15,
    code: 'WELCOME15',
    trigger: 'scroll',
    ...patch,
  });

  it('turns on with 10 percent, no code yet and the delay trigger', () => {
    const site = couponOn();

    expect(site.apps.coupon).toEqual({
      enabled: true,
      config: { percent: 10, code: '', trigger: 'delay' },
    });
    expect(siteSchema.safeParse(site).success).toBe(true);
    expect(enableApp(base, 'coupon', section)).toBe(base);
  });

  it('saves a valid coupon and ignores the same one saved twice', () => {
    const saved = setSiteWideConfig(couponOn(), 'coupon', offer());

    expect(saved.apps.coupon?.config).toEqual(offer());
    expect(setSiteWideConfig(saved, 'coupon', offer())).toBe(saved);
  });

  it.each([
    ['percent outside the set', { percent: 25 as unknown as 5 }],
    ['lowercase code', { code: 'welcome' }],
    ['code with a space', { code: 'WEL COME' }],
    ['code too short', { code: 'AB' }],
    ['code too long', { code: 'A'.repeat(21) }],
    ['trigger outside the set', { trigger: 'click' as unknown as 'delay' }],
  ])('refuses %s', (_name, patch) => {
    const site = couponOn();

    expect(setSiteWideConfig(site, 'coupon', offer(patch))).toBe(site);
  });

  it('does nothing while the app is off and keeps the config when turned on again', () => {
    const saved = setSiteWideConfig(couponOn(), 'coupon', offer());
    const off = disableApp(saved, 'coupon');

    expect(setSiteWideConfig(off, 'coupon', offer({ percent: 5 }))).toBe(off);
    expect(enableSiteWide(off, 'coupon', texts).apps.coupon?.config).toEqual(offer());
  });
});
