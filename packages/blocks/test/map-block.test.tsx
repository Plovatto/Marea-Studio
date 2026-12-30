import {
  LANGUAGES,
  presetAnimation,
  sectionSchema,
  siteSchema,
  type LocationConfig,
  type Site,
} from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite } from '../src/index.ts';
import { styles } from './styles-source.ts';
import { faq, site } from './fixtures.ts';

const HOSTILE = '<script>alert(1)</script><img src=x onerror=alert(1)>';

const place = sectionSchema.parse({
  ...faq,
  id: 'placesec001',
  type: 'map',
  content: { title: 'Where to find us' },
  items: [],
  hide: {},
  offsets: {},
  animation: presetAnimation('map', 'padrao'),
});

const config = (patch: Partial<LocationConfig> = {}): LocationConfig => ({
  sectionId: place.id,
  address: 'Rua das Flores, 100 - São Paulo',
  hours: 'Seg a sex, 9h às 18h\nSáb, 9h às 13h',
  phone: '(11) 91234-5678',
  ...patch,
});

const withPlace = (patch: Partial<LocationConfig> = {}, enabled = true, section = place): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { location: { enabled, config: config(patch) } },
  });

const draw = (target: Site, lang: Site['i18n']['main'] = 'pt-BR') =>
  renderToStaticMarkup(renderSite(target, lang));

const sectionOf = (markup: string) =>
  /<section id="placesec001".*?<\/section>/su.exec(markup)?.[0] ?? '';

describe('map block with the location app', () => {
  it('draws address, hours and phone as a description list', () => {
    const markup = sectionOf(draw(withPlace()));

    expect(markup).toContain('<dt>Endereço</dt><dd>Rua das Flores, 100 - São Paulo</dd>');
    expect(markup).toContain(
      '<dt>Horário</dt><dd class="mb-place-hours">Seg a sex, 9h às 18h\nSáb, 9h às 13h</dd>',
    );
    expect(markup).toContain(
      '<dt>Telefone</dt><dd><a href="tel:11912345678">(11) 91234-5678</a></dd>',
    );
  });

  it('links the directions button to the fixed Google Maps search, in a new tab', () => {
    const markup = sectionOf(draw(withPlace()));
    const link = /<a class="mb-button"[^>]*>/u.exec(markup)?.[0] ?? '';

    expect(link).toContain(
      'href="https://www.google.com/maps/search/?api=1&amp;query=Rua%20das%20Flores%2C%20100%20-%20S%C3%A3o%20Paulo"',
    );
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
    expect(link).toContain('aria-label="Como chegar (Google Maps, abre em uma nova aba)"');
    expect(markup).toContain('>Como chegar</a>');
  });

  it('draws the right side as an inline decorative drawing, never a frame or a script', () => {
    const markup = sectionOf(draw(withPlace()));
    const drawing = /<svg class="mb-place-art".*?<\/svg>/su.exec(markup)?.[0] ?? '';

    expect(drawing).toContain('aria-hidden="true"');
    expect(drawing).not.toContain('<title');
    expect(markup).not.toMatch(/<iframe|<script|<img|<embed|<object/u);
    expect(markup).not.toMatch(/src=|url\(/u);
  });

  it('hides each row that is empty and keeps the rest', () => {
    const noPhone = sectionOf(draw(withPlace({ phone: '' })));
    const noHours = sectionOf(draw(withPlace({ hours: '' })));

    expect(noPhone).not.toContain('Telefone');
    expect(noPhone).not.toContain('tel:');
    expect(noPhone).toContain('Horário');
    expect(noHours).not.toContain('Horário');
    expect(noHours).toContain('Endereço');
  });

  it('has no directions button without an address', () => {
    const markup = sectionOf(draw(withPlace({ address: '' })));

    expect(markup).not.toContain('google.com');
    expect(markup).not.toContain('mb-button');
    expect(markup).not.toContain('Endereço');
    expect(markup).toContain('Seg a sex');
  });

  it('keeps the address but drops the button when the link would pass 2,048 characters', () => {
    const address = '😀'.repeat(200);
    const markup = sectionOf(draw(withPlace({ address })));

    expect(markup).toContain(`<dd>${address}</dd>`);
    expect(markup).not.toContain('google.com');
    expect(markup).not.toContain('mb-button');
  });

  it('draws only the title when nothing is filled in or the app is off', () => {
    const empty = sectionOf(draw(withPlace({ address: '', hours: '', phone: '' })));
    const off = sectionOf(draw(withPlace({}, false)));

    for (const markup of [empty, off]) {
      expect(markup).toContain('Where to find us');
      expect(markup).not.toContain('mb-place');
      expect(markup).not.toContain('<dl');
    }
  });

  it('draws no details while the items part of the section is hidden', () => {
    const hiddenPart = sectionSchema.parse({ ...place, hide: { itens: true } });

    expect(sectionOf(draw(withPlace({}, true, hiddenPart)))).not.toContain('mb-place');
  });

  it('draws nothing for a hidden section', () => {
    const hidden = sectionSchema.parse({ ...place, hidden: true });

    expect(draw(withPlace({}, true, hidden))).not.toContain('placesec001');
  });

  it('draws the details only in the section the app points to', () => {
    const second = sectionSchema.parse({ ...place, id: 'placesec002' });
    const both = siteSchema.parse({ ...withPlace(), sections: [...withPlace().sections, second] });
    const markup = draw(both);

    expect(markup.match(/class="mb-items mb-card mb-place"/g)).toHaveLength(1);
    expect(sectionOf(markup)).toContain('mb-place');
  });

  it('writes the texts as text, never as markup', () => {
    const markup = sectionOf(draw(withPlace({ address: HOSTILE, hours: HOSTILE })));

    expect(markup).not.toContain('<script');
    expect(markup).not.toContain('<img');
    expect(markup).toContain('&lt;script&gt;');
    expect(markup).toContain('query=%3Cscript%3E');
  });

  it('keeps emoji and accents in the text and in the link', () => {
    const markup = sectionOf(draw(withPlace({ address: 'Café 😀, Zürich' })));

    expect(markup).toContain('Café 😀, Zürich');
    expect(markup).toContain('query=Caf%C3%A9%20%F0%9F%98%80%2C%20Z%C3%BCrich');
  });

  it('labels the rows and the button in the page language, in all 12 languages', () => {
    const pages = LANGUAGES.map((lang) => sectionOf(draw(withPlace(), lang)));
    const labels = pages.map((page) => /<dt>([^<]*)<\/dt>/u.exec(page)?.[1]);
    const buttons = pages.map(
      (page) => /<a class="mb-button"[^>]*aria-label="([^"]*)"/u.exec(page)?.[1],
    );

    expect(labels.every((label) => label !== undefined && label !== '')).toBe(true);
    expect(new Set(labels).size).toBeGreaterThan(8);
    expect(buttons.every((label) => label !== undefined && label !== '')).toBe(true);
    expect(new Set(buttons).size).toBe(LANGUAGES.length);
    expect(draw(withPlace(), 'en')).toContain('>Get directions</a>');
  });
});

describe('map block styles', () => {
  it('lives after the built-in blocks and before the motion rules', () => {
    const own = styles.indexOf('.mb-place {');

    expect(own).toBeGreaterThan(styles.indexOf('.mb-testimonial-figure {'));
    expect(own).toBeLessThan(styles.indexOf('@keyframes mb-confetti'));
  });

  it('wraps the two sides without a media query and keeps long words inside', () => {
    const place = styles.slice(styles.indexOf('.mb-place {'), styles.indexOf('.mb-place-info {'));

    expect(place).toContain('repeat(auto-fit, minmax(min(100%, 240px), 1fr))');
    expect(styles).toContain('.mb-place-list dd {\n  margin: 2px 0 0;\n  overflow-wrap: anywhere;');
    expect(styles).toContain('.mb-place-hours {\n  white-space: pre-line;');
  });

  it('paints the drawing with the site accent and loads nothing from outside', () => {
    const drawing = styles.slice(
      styles.indexOf('.mb-place-art {'),
      styles.indexOf('@keyframes mb-confetti'),
    );

    expect(drawing).toContain('var(--mb-accent)');
    expect(drawing).not.toMatch(/url\(|@import|animation|transition/u);
  });
});
