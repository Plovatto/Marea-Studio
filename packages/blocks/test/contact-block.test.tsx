import {
  LANGUAGES,
  presetAnimation,
  sectionSchema,
  siteSchema,
  type ContactFormConfig,
  type Site,
} from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite, type EditorView } from '../src/index.ts';
import styles from '../src/styles.css?raw';
import { faq, site } from './fixtures.ts';

const HOSTILE = '<script>alert(1)</script><img src=x onerror=alert(1)>';

const field = (index: number, patch: object = {}) => ({
  id: `field${String(index).padStart(6, '0')}`,
  label: `Field ${String(index)}`,
  type: 'text',
  required: false,
  ...patch,
});

const form = sectionSchema.parse({
  ...faq,
  id: 'contactsec1',
  type: 'contact',
  content: { title: 'Talk to us', button: 'Send message' },
  items: [
    field(1, { label: 'Your name', type: 'name', required: true }),
    field(2, { label: 'Your e-mail', type: 'email', required: true }),
    field(3, { label: 'Phone', type: 'phone' }),
    field(4, { label: 'Subject' }),
    field(5, { label: 'Message', type: 'long_text' }),
  ],
  hide: {},
  offsets: {},
  animation: presetAnimation('contact', 'padrao'),
});

const config = (patch: Partial<ContactFormConfig> = {}): ContactFormConfig => ({
  sectionId: form.id,
  notify: true,
  ...patch,
});

const withForm = (section = form, enabled = true, patch: Partial<ContactFormConfig> = {}): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { contact_form: { enabled, config: config(patch) } },
  });

const EDITOR: EditorView = { selectedId: null, picked: null };

const inEditor = (target: Site, lang: Site['i18n']['main'] = 'pt-BR') =>
  renderToStaticMarkup(renderSite(target, lang, EDITOR));

const published = (target: Site, lang: Site['i18n']['main'] = 'pt-BR') =>
  renderToStaticMarkup(renderSite(target, lang));

const sectionOf = (markup: string) => {
  const start = markup.indexOf('<section id="contactsec1"');
  return start === -1 ? '' : markup.slice(start, markup.indexOf('</section>', start));
};

describe('contact block in the editor with the app on', () => {
  const markup = sectionOf(inEditor(withForm()));

  it('draws one labelled control for each field, in order', () => {
    const labels = Array.from(markup.matchAll(/<label[^>]*for="([^"]*)"/gu), (match) => match[1]);

    expect(labels).toEqual([
      'contactsec1-field000001',
      'contactsec1-field000002',
      'contactsec1-field000003',
      'contactsec1-field000004',
      'contactsec1-field000005',
    ]);
    for (const label of ['Your name', 'Your e-mail', 'Phone', 'Subject', 'Message']) {
      expect(markup).toContain(`>${label}</span>`);
    }
  });

  it('uses the control that matches each field type', () => {
    expect(markup).toContain('type="text" autoComplete="name"');
    expect(markup).toContain('type="email" autoComplete="email"');
    expect(markup).toContain('type="tel" autoComplete="tel"');
    expect(markup).toContain('type="text" autoComplete="off"');
    expect(markup).toContain('<textarea');
  });

  it('marks the required fields and no other', () => {
    expect(markup.match(/required=""/gu)).toHaveLength(2);
    expect(markup.match(/aria-hidden="true"> \*/gu)).toHaveLength(2);
  });

  it('disables every control and draws a button that does nothing', () => {
    expect(markup).toContain('<fieldset class="mb-contact-fields" disabled="">');
    expect(markup).not.toContain('<form');
    expect(markup).not.toContain('type="submit"');
    expect(markup).not.toContain('action=');
    expect(markup).toContain('Send message');
    expect(markup).not.toContain('<a class="mb-button"');
  });

  it('says that it is a preview, in the page language, in all 12 languages', () => {
    const notes = LANGUAGES.map(
      (lang) =>
        /class="mb-contact-note">([^<]*)</u.exec(sectionOf(inEditor(withForm(), lang)))?.[1],
    );

    expect(notes.every((note) => note !== undefined && note !== '')).toBe(true);
    expect(new Set(notes).size).toBe(LANGUAGES.length);
    expect(inEditor(withForm(), 'en')).toContain(
      'Preview: the form only sends messages on the published page.',
    );
  });

  it('writes the labels and the button as text, never as markup', () => {
    const hostile = sectionSchema.parse({
      ...form,
      content: { title: HOSTILE, button: HOSTILE.slice(0, 30) },
      items: [field(1, { label: HOSTILE, required: true })],
    });
    const drawn = sectionOf(inEditor(withForm(hostile)));

    expect(drawn).not.toContain('<script>');
    expect(drawn).not.toContain('<img');
    expect(drawn).toContain('&lt;script&gt;');
  });

  it('keeps emoji and accents in the labels', () => {
    const accents = sectionSchema.parse({
      ...form,
      items: [field(1, { label: 'Endereço de e-mail 😀', type: 'email', required: true })],
    });

    expect(sectionOf(inEditor(withForm(accents)))).toContain('Endereço de e-mail 😀');
  });

  it('marks the labels and the button so the canvas can edit them', () => {
    expect(markup).toContain('data-field="label" data-item="field000001"');
    expect(markup).toContain('data-field="button"');
  });

  it('draws no controls while the items part is hidden', () => {
    const hidden = sectionSchema.parse({ ...form, hide: { itens: true } });
    const drawn = sectionOf(inEditor(withForm(hidden)));

    expect(drawn).toContain('Talk to us');
    expect(drawn).not.toContain('mb-contact');
  });
});

describe('contact block without a working app', () => {
  it('draws only the title in the editor while the app is off', () => {
    const drawn = sectionOf(inEditor(withForm(form, false)));

    expect(drawn).toContain('Talk to us');
    expect(drawn).not.toContain('mb-contact');
  });

  it('draws only the title when the app points to another section', () => {
    const other = sectionSchema.parse({ ...form, id: 'contactsec2' });
    const target = siteSchema.parse({
      ...site,
      sections: [...site.sections, form, other],
      apps: { contact_form: { enabled: true, config: config({ sectionId: 'contactsec2' }) } },
    });

    expect(sectionOf(inEditor(target))).not.toContain('mb-contact');
  });

  it('draws only the title in the editor when there is no app at all', () => {
    const bare = siteSchema.parse({ ...site, sections: [...site.sections, form] });

    expect(sectionOf(inEditor(bare))).toContain('Talk to us');
    expect(sectionOf(inEditor(bare))).not.toContain('mb-contact');
  });
});

describe('contact section on the published page', () => {
  const other = sectionSchema.parse({ ...form, id: 'contactsec2' });

  it('is drawn while the app is on and hosts it, and not otherwise', () => {
    const drawn = sectionOf(published(withForm()));

    expect(drawn).toContain('Talk to us');
    expect(drawn).toContain('mb-contact');
    expect(sectionOf(published(withForm(form, false)))).toBe('');
    expect(published(withForm(form, false))).not.toContain('Talk to us');
    expect(published(withForm(form, false))).not.toContain('mb-contact');
  });

  it('draws only the section the app hosts when there are two', () => {
    const target = siteSchema.parse({
      ...site,
      sections: [...site.sections, form, other],
      apps: { contact_form: { enabled: true, config: config({ sectionId: 'contactsec2' }) } },
    });
    const page = published(target);

    expect(page).toContain('<section id="contactsec2"');
    expect(page).not.toContain('<section id="contactsec1"');
  });

  it('keeps a hidden section hidden even when the app hosts it', () => {
    const hidden = sectionSchema.parse({ ...form, hidden: true });

    expect(sectionOf(published(withForm(hidden)))).toBe('');
  });

  it('leaves the other sections as they were while the app is off', () => {
    const before = published(site);
    const after = published(withForm(form, false));

    expect(after).toBe(before);
  });

  it('is drawn in the translation preview with the app on', () => {
    const preview = renderToStaticMarkup(renderSite(withForm(), 'en', undefined, undefined, true));

    expect(preview).toContain('mb-contact');
  });

  it('is a target for the navigation only while the app hosts it', () => {
    const linked = (enabled: boolean) =>
      siteSchema.parse({
        ...withForm(form, enabled),
        nav: { ...site.nav, links: [{ text: 'Contact', targetSectionId: form.id }] },
      });

    expect(published(linked(true))).toContain(`href="#${form.id}"`);
    expect(published(linked(false))).not.toContain(`href="#${form.id}"`);
  });

  it('draws only the title when the items part is hidden', () => {
    const drawn = sectionOf(
      published(withForm(sectionSchema.parse({ ...form, hide: { itens: true } }))),
    );

    expect(drawn).toContain('Talk to us');
    expect(drawn).not.toContain('mb-contact');
  });
});

describe('contact block styles', () => {
  it('lives after the built-in blocks and before the motion rules', () => {
    const own = styles.indexOf('.mb-contact {');

    expect(own).toBeGreaterThan(styles.indexOf('.mb-testimonial-figure {'));
    expect(own).toBeLessThan(styles.indexOf('@keyframes mb-confetti'));
  });

  it('keeps the fieldset from widening its parent and long words inside', () => {
    const fieldset = styles.slice(
      styles.indexOf('.mb-contact-fields {'),
      styles.indexOf('.mb-contact-field {'),
    );

    expect(fieldset).toContain('min-inline-size: 0');
    expect(styles).toContain('.mb-contact-label {\n  overflow-wrap: anywhere;');
  });

  it('lets a click on a disabled control reach the section so the canvas can select it', () => {
    expect(styles).toContain('.mb-contact-input:disabled {\n  pointer-events: none;\n}');
  });

  it('draws the error line and the wrong border in a color that follows the palette', () => {
    const own = styles.slice(styles.indexOf('.mb-contact {'), styles.indexOf('.mb-notice {'));

    expect(own).toContain('color: color-mix(in srgb, #b42318 60%, var(--mb-fg));');
    expect(own).toContain('border-color: color-mix(in srgb, #b42318 60%, var(--mb-fg));');
    expect(own).not.toMatch(/color: #b42318/u);
  });

  it('loads nothing from outside', () => {
    const own = styles.slice(styles.indexOf('.mb-contact {'), styles.indexOf('.mb-notice {'));

    expect(own).not.toMatch(/url\(|@import/u);
  });
});
