import { LANGUAGES, siteSchema, type CouponConfig, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { couponVersion } from '../src/coupon-version.ts';
import { renderSite } from '../src/index.ts';
import styles from '../src/styles.css?raw';
import { rule, site } from './fixtures.ts';

const config = (patch: Partial<CouponConfig> = {}): CouponConfig => ({
  percent: 10,
  code: 'WELCOME10',
  trigger: 'delay',
  ...patch,
});

const withApp = (patch: Partial<CouponConfig> = {}, enabled = true): Site =>
  siteSchema.parse({ ...site, apps: { coupon: { enabled, config: config(patch) } } });

const markup = (target: Site, lang: Site['i18n']['main'] = 'pt-BR', preview = true) =>
  renderToStaticMarkup(renderSite(target, lang, undefined, undefined, preview));

const popupOf = (page: string) => {
  const start = page.indexOf('class="mb-coupon"');
  return start === -1 ? '' : page.slice(start, page.indexOf('</svg></button></div>', start));
};

describe('coupon pop-up', () => {
  it('is a labelled dialog with the code, a copy button and a close button', () => {
    const popup = popupOf(markup(withApp()));

    expect(popup).toMatch(/role="dialog" aria-labelledby="[^"]+"/u);
    expect(popup).toContain('>10% de desconto para você</p>');
    expect(popup).toContain('<code class="mb-coupon-code">WELCOME10</code>');
    expect(popup).toContain('>Copiar código</button>');
    expect(popup).toContain('aria-label="Fechar"');
    expect(popup).toContain('role="status"');
  });

  it('is not drawn on a published page until its trigger fires', () => {
    expect(markup(withApp(), 'pt-BR', false)).not.toContain('mb-coupon');
  });

  it('has its text in all 12 languages, with the percent and the code filled in', () => {
    const titles = LANGUAGES.map((lang) => {
      const popup = popupOf(markup(withApp({ percent: 15 }), lang));
      return /class="mb-coupon-title">([^<]*)</u.exec(popup)?.[1];
    });

    expect(new Set(titles).size).toBe(LANGUAGES.length);
    for (const title of titles) {
      expect(title).toMatch(/15/u);
      expect(title).not.toContain('{');
    }
    expect(popupOf(markup(withApp(), 'en'))).toContain('>Copy code</button>');
  });

  it('writes the percent the way the page language does', () => {
    expect(popupOf(markup(withApp(), 'tr'))).toMatch(/%10/u);
    expect(popupOf(markup(withApp(), 'fr'))).toMatch(/10\s%/u);
  });

  it('shows each discount of the closed set', () => {
    for (const percent of [5, 10, 15, 20] as const) {
      expect(popupOf(markup(withApp({ percent })))).toContain(`${String(percent)}%`);
    }
  });

  const slippedConfig = (patch: Record<string, unknown>) =>
    ({
      ...site,
      apps: { coupon: { enabled: true, config: { ...config(), ...patch } } },
    }) as unknown as Site;

  const slipped = (code: string): Site => ({
    ...site,
    apps: { coupon: { enabled: true, config: config({ code }) } },
  });

  it.each([
    ['empty code', withApp({ code: '' })],
    ['lowercase code that slipped in', slipped('welcome')],
    ['markup that slipped in as a code', slipped('<B>X</B>')],
    ['trigger that slipped in', slippedConfig({ trigger: 'click' })],
    ['percent that slipped in', slippedConfig({ percent: 25 })],
    ['field that slipped in', slippedConfig({ extra: 'x' })],
    ['app off', withApp({}, false)],
  ])('is not drawn for %s', (_name, target) => {
    expect(markup(target)).not.toContain('mb-coupon');
  });

  it('shows after the cookie notice in the same dock when both are on', () => {
    const both = siteSchema.parse({
      ...site,
      apps: {
        cookie_notice: { enabled: true, config: { position: 'bar', privacyUrl: '' } },
        coupon: { enabled: true, config: config() },
      },
    });
    const page = markup(both);

    expect(page.match(/class="mb-dock"/g)).toHaveLength(1);
    expect(page.indexOf('mb-coupon')).toBeGreaterThan(page.indexOf('mb-notice'));
    expect(page.indexOf('mb-notice')).toBeGreaterThan(page.indexOf('mb-dock'));
  });

  it('disables the buttons in a preview, where nothing can be changed', () => {
    const popup = popupOf(markup(withApp()));

    expect(popup.match(/disabled=""/g)).toHaveLength(2);
  });
});

describe('coupon version', () => {
  it('changes with the discount, the code and the trigger, and is stable otherwise', () => {
    const base = couponVersion(config());

    expect(couponVersion(config())).toBe(base);
    expect(couponVersion(config({ percent: 15 }))).not.toBe(base);
    expect(couponVersion(config({ code: 'OTHER' }))).not.toBe(base);
    expect(couponVersion(config({ trigger: 'exit' }))).not.toBe(base);
    expect(base).toMatch(/^[0-9a-z]{1,8}$/u);
  });
});

describe('coupon pop-up styles', () => {
  it('is a dialog that takes focus itself, with the close button outside the scrolling part', () => {
    const popup = popupOf(markup(withApp()));

    expect(popup).toMatch(/^class="mb-coupon" role="dialog"[^>]*tabindex="-1"/u);
    expect(popup.indexOf('mb-coupon-close')).toBeGreaterThan(popup.lastIndexOf('mb-coupon-status'));
    expect(popup.slice(popup.indexOf('mb-coupon-close'))).not.toContain('mb-coupon-body');
    expect(popup.slice(0, popup.indexOf('mb-coupon-close'))).toContain('class="mb-coupon-body"');
  });

  it('keeps the close button on a short screen: the card has a height limit and the body scrolls', () => {
    expect(rule('.mb-coupon')).toMatch(/max-height: max\(9rem, calc\(100dvh - 12rem/u);
    expect(rule('.mb-coupon')).not.toContain('overflow');
    expect(rule('.mb-coupon-body')).toContain('overflow-y: auto');
    expect(rule('.mb-coupon-body')).toContain('min-height: 0');
    expect(rule('.mb-coupon-close')).toContain('position: absolute');
  });

  it('lets clicks through the dock; only the cards take them', () => {
    expect(rule('.mb-dock')).toContain('pointer-events: none');
    expect(rule('.mb-coupon')).toContain('pointer-events: auto');
  });

  it('sits in the dock, which stays below the menu and out of print', () => {
    expect(rule('.mb-coupon')).toContain('pointer-events: auto');
    expect(rule('.mb-coupon')).toContain('env(safe-area-inset-bottom');
  });

  it('has touch targets of 44 px and a visible focus ring', () => {
    expect(rule('.mb-coupon-copy')).toContain('min-height: 44px');
    expect(rule('.mb-coupon-close')).toContain('width: 44px');
    expect(rule('.mb-coupon-close')).toContain('height: 44px');
    expect(styles).toContain('.mb-coupon-copy:focus-visible');
  });

  it('has fixed, high contrast colours', () => {
    expect(rule('.mb-coupon')).toContain('background: #fff');
    expect(rule('.mb-coupon')).toContain('color: #1f2328');
    expect(rule('.mb-coupon-copy')).toContain('background: #1f2328');
    expect(rule('.mb-coupon-copy')).toContain('color: #fff');
  });

  it('lets the visitor select the whole code with one tap', () => {
    expect(rule('.mb-coupon-code')).toContain('user-select: all');
  });

  it('comes after the built-in blocks and before the motion rules', () => {
    expect(styles.indexOf('.mb-coupon {')).toBeGreaterThan(styles.indexOf('.mb-place-pin circle'));
    expect(styles.indexOf('.mb-coupon {')).toBeLessThan(styles.indexOf('@keyframes mb-confetti'));
  });
});
