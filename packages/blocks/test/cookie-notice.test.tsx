import { LANGUAGES, siteSchema, type CookieNoticeConfig, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite } from '../src/index.ts';
import styles from '../src/styles.css?raw';
import { rule, site } from './fixtures.ts';

const config = (patch: Partial<CookieNoticeConfig> = {}): CookieNoticeConfig => ({
  position: 'bar',
  privacyUrl: 'https://example.com/privacy',
  ...patch,
});

const withApp = (patch: Partial<CookieNoticeConfig> = {}, enabled = true): Site =>
  siteSchema.parse({ ...site, apps: { cookie_notice: { enabled, config: config(patch) } } });

const markup = (target: Site, lang: Site['i18n']['main'] = 'pt-BR', preview?: boolean) =>
  renderToStaticMarkup(renderSite(target, lang, undefined, undefined, preview));

const noticeOf = (page: string) => {
  const start = page.indexOf('class="mb-notice"');
  return start === -1 ? '' : page.slice(start, page.indexOf('</section>', start));
};

describe('cookie notice', () => {
  it('is a labelled region with the fixed text and one button, in the page language', () => {
    const page = markup(withApp());

    expect(page.match(/class="mb-notice"/g)).toHaveLength(1);
    expect(page).toContain(
      '<section class="mb-notice" data-position="bar" aria-label="Aviso de privacidade">',
    );
    expect(page).toContain('Este site guarda no seu navegador só o que precisa para funcionar');
    expect(noticeOf(page).match(/<button type="button"/g)).toHaveLength(1);
    expect(page).toContain('>Entendi</button>');
  });

  it('has its text in all 12 languages', () => {
    const texts = LANGUAGES.map(
      (lang) => /class="mb-notice"[^>]*><p>([^<]*)<\/p>/u.exec(markup(withApp(), lang))?.[1],
    );

    expect(texts.every((text) => text !== undefined && text.length > 20)).toBe(true);
    expect(new Set(texts).size).toBe(LANGUAGES.length);
    expect(markup(withApp(), 'en')).toContain('>Got it</button>');
  });

  it('keeps the position the owner picked', () => {
    expect(markup(withApp({ position: 'corner' }))).toContain('data-position="corner"');
    expect(markup(withApp())).toContain('data-position="bar"');
  });

  it('draws the privacy link only for an https address, in the page language', () => {
    const page = markup(withApp());

    expect(page).toContain(
      '<a href="https://example.com/privacy" rel="noopener noreferrer">Política de privacidade</a>',
    );
    expect(markup(withApp(), 'en')).toContain('>Privacy policy</a>');
    expect(noticeOf(markup(withApp({ privacyUrl: '' })))).not.toContain('<a ');
  });

  it('refuses to draw an address that is not a plain https address, even if one slipped in', () => {
    const slipped = (privacyUrl: string): Site => ({
      ...site,
      apps: { cookie_notice: { enabled: true, config: config({ privacyUrl }) } },
    });

    for (const url of [
      'javascript:alert(1)',
      'data:text/html,<b>x</b>',
      'http://example.com/privacy',
      'https://user:pass@example.com/',
      'https://example.com/"><script>alert(1)</script>',
      'https://localhost/privacy',
    ]) {
      const page = markup(slipped(url));

      expect(noticeOf(page)).not.toContain('<a ');
      expect(page).not.toContain('<script');
      expect(page).toContain('class="mb-notice"');
    }
  });

  it('draws nothing when the app is off or was never on', () => {
    expect(markup(withApp({}, false))).not.toContain('mb-notice');
    expect(markup(site)).not.toContain('mb-notice');
    expect(markup(site)).not.toContain('mb-dock');
  });

  it('puts no script, handler or form in the page', () => {
    const page = markup(withApp());
    const notice = page.slice(page.indexOf('class="mb-notice"'));

    expect(notice).not.toMatch(/<script|<form|onclick|javascript:/iu);
  });

  it('turns the button off in a preview, so the editor never stores a choice', () => {
    expect(markup(withApp(), 'pt-BR', true)).toContain('<button type="button" disabled="">');
    expect(markup(withApp(), 'pt-BR', false)).not.toContain('disabled');
    expect(
      renderToStaticMarkup(renderSite(withApp(), 'pt-BR', { selectedId: null, picked: null })),
    ).toContain('disabled=""');
  });

  it('sits in the same bottom dock as the WhatsApp button, below it, after every section', () => {
    const both = siteSchema.parse({
      ...site,
      apps: {
        cookie_notice: { enabled: true, config: config() },
        whatsapp: {
          enabled: true,
          config: { phone: '5511912345678', label: 'Oi', message: '', position: 'right' },
        },
      },
    });
    const page = markup(both);

    expect(page.match(/class="mb-dock"/g)).toHaveLength(1);
    expect(page.indexOf('mb-dock')).toBeGreaterThan(page.lastIndexOf('class="mb-section'));
    expect(page.indexOf('mb-whatsapp')).toBeGreaterThan(page.indexOf('mb-dock'));
    expect(page.indexOf('mb-notice')).toBeGreaterThan(page.indexOf('mb-whatsapp'));
  });
});

describe('cookie notice styles', () => {
  it('stays below the menu and out of print', () => {
    const level = Number(/z-index: (\d+)/u.exec(rule('.mb-dock'))?.[1]);
    const header = Number(/z-index: (\d+)/u.exec(rule('.mb-header'))?.[1]);
    const start = styles.indexOf('@media print {');

    expect(level).toBeLessThan(header);
    expect(styles.slice(start, styles.indexOf('\n}\n', start))).toContain('.mb-dock');
  });

  it('respects the safe areas and has a visible focus ring', () => {
    expect(rule('.mb-notice')).toContain('env(safe-area-inset-bottom');
    expect(rule('.mb-notice')).toContain('env(safe-area-inset-left');
    expect(rule('.mb-notice')).toContain('env(safe-area-inset-right');
    expect(styles).toContain('.mb-notice button:focus-visible');
  });

  it('has no animation or transition, so reduced motion has nothing to turn off', () => {
    const start = styles.indexOf('.mb-notice {');
    const end = styles.indexOf('@keyframes mb-confetti', start);

    expect(styles.slice(start, end)).not.toMatch(/animation|transition|transform/u);
  });

  it('comes after the built-in blocks and before the motion rules', () => {
    expect(styles.indexOf('.mb-notice {')).toBeGreaterThan(styles.indexOf('.mb-place-pin circle'));
    expect(styles.indexOf('.mb-notice {')).toBeLessThan(styles.indexOf('@keyframes mb-confetti'));
  });

  it('has a touch target of at least 44 px on the button', () => {
    expect(rule('.mb-notice button')).toContain('min-height: 44px');
  });

  it('has enough contrast: white on a dark fill, dark on a white button', () => {
    expect(rule('.mb-notice')).toContain('background: #1f2328');
    expect(rule('.mb-notice')).toContain('color: #fff');
    expect(rule('.mb-notice button')).toContain('background: #fff');
    expect(rule('.mb-notice button')).toContain('color: #1f2328');
  });
});
