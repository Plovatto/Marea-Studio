import { LANGUAGES, siteSchema, type Site, type WhatsappConfig } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite } from '../src/render-site.tsx';
import { styles } from './styles-source.ts';
import { rule, site } from './fixtures.ts';

const config = (patch: Partial<WhatsappConfig> = {}): WhatsappConfig => ({
  phone: '5511912345678',
  label: 'Fale conosco',
  message: 'Olá! Vim pelo site.',
  position: 'right',
  ...patch,
});

const withApp = (patch: Partial<WhatsappConfig> = {}, enabled = true): Site =>
  siteSchema.parse({ ...site, apps: { whatsapp: { enabled, config: config(patch) } } });

const markup = (target: Site, lang: Site['i18n']['main'] = 'pt-BR') =>
  renderToStaticMarkup(renderSite(target, lang));

describe('whatsapp button', () => {
  it('draws one link to wa.me that opens in a new tab without opener or referrer', () => {
    const page = markup(withApp());

    expect(page.match(/class="mb-whatsapp"/g)).toHaveLength(1);
    expect(page).toContain(
      'href="https://wa.me/5511912345678?text=Ol%C3%A1!%20Vim%20pelo%20site."',
    );
    expect(page).toContain('target="_blank"');
    expect(page).toContain('rel="noopener noreferrer"');
    expect(page).toContain('<span>Fale conosco</span>');
  });

  it('has an accessible name that holds the visible label, in the page language', () => {
    expect(markup(withApp())).toContain(
      'aria-label="Fale conosco (WhatsApp, abre em uma nova aba)"',
    );
    expect(markup(withApp({ label: 'Talk to us' }), 'en')).toContain(
      'aria-label="Talk to us (WhatsApp, opens in a new tab)"',
    );
  });

  it('has a localized name in all 12 languages', () => {
    const names = LANGUAGES.map(
      (lang) => /aria-label="([^"]*WhatsApp[^"]*)"/u.exec(markup(withApp(), lang))?.[1],
    );

    expect(names.every((name) => name?.includes('Fale conosco'))).toBe(true);
    expect(new Set(names).size).toBe(LANGUAGES.length);
  });

  it('keeps the side the owner picked', () => {
    expect(markup(withApp({ position: 'left' }))).toContain('data-position="left"');
    expect(markup(withApp())).toContain('data-position="right"');
  });

  it('draws text as text, never as markup', () => {
    const hostile = '<img src=x onerror=alert(1)>';
    const page = markup(withApp({ label: hostile, message: hostile }));

    expect(page).not.toContain('<img src=x');
    expect(page).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(page).toContain('?text=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');
  });

  it('draws nothing when the app is off, was never on or has no number yet', () => {
    expect(markup(withApp({}, false))).not.toContain('mb-whatsapp');
    expect(markup(site)).not.toContain('mb-whatsapp');
    expect(markup(withApp({ phone: '' }))).not.toContain('mb-whatsapp');
  });

  it('sits after the last section and the menu, outside every section', () => {
    const page = markup(withApp());

    expect(page.indexOf('mb-whatsapp')).toBeGreaterThan(page.lastIndexOf('</section>'));
    expect(page.indexOf('mb-whatsapp')).toBeGreaterThan(page.indexOf('mb-header'));
  });
});

describe('whatsapp button styles', () => {
  it('stays below the menu, so an open mobile menu is never covered', () => {
    const level = (selector: string) => Number(/z-index: (\d+)/u.exec(rule(selector))?.[1]);

    expect(level('.mb-dock')).toBeLessThan(level('.mb-header'));
    expect(level('.mb-dock')).toBeGreaterThan(7);
  });

  it('reserves its own room at the end of the page, so it never hides the last line', () => {
    expect(rule('.mb-whatsapp')).toMatch(/height: calc\(5rem/u);
    expect(rule('.mb-whatsapp a')).toContain('bottom: calc(1rem');
  });

  it('floats with sticky so it stays inside the page frame', () => {
    expect(rule('.mb-dock')).toContain('position: sticky');
    expect(rule('.mb-whatsapp a')).toContain('env(safe-area-inset-bottom');
    expect(rule('.mb-whatsapp a')).toContain('env(safe-area-inset-right');
    expect(rule(".mb-whatsapp[data-position='left'] a")).toContain('env(safe-area-inset-left');
  });

  it('keeps a visible focus ring and enough contrast', () => {
    expect(rule('.mb-whatsapp a:focus-visible')).toContain('outline: 3px solid');
    expect(rule('.mb-whatsapp a:focus-visible')).toContain('background: #075e54');
    expect(rule('.mb-whatsapp a:focus-visible')).toContain('color: #fff');
    expect(rule('.mb-whatsapp a')).toContain('background: #25d366');
    expect(rule('.mb-whatsapp a')).toContain('color: #06301f');
    expect(rule('.mb-whatsapp a')).toContain('height: 58px');
  });

  it('has no animation or transition, so reduced motion has nothing to turn off', () => {
    const start = styles.indexOf('.mb-dock {');
    const end = styles.indexOf('@media (prefers-reduced-motion: reduce)', start);

    expect(styles.slice(start, end)).not.toMatch(/animation|transition|transform/u);
  });

  it('is left out of print', () => {
    const start = styles.indexOf('@media print {');

    expect(styles.slice(start, styles.indexOf('\n}\n', start))).toContain('.mb-dock');
  });
});
