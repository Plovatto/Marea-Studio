import { LANGUAGES, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { styles } from './styles-source.ts';
import { expectInertForm, inEditor, sectionMarkup, site } from './fixtures.ts';

const HOST = 'testimsec1';

const hosted = (
  enabled = true,
  edit: (section: object) => object = (section) => section,
  sectionId = HOST,
): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section) => (section.id === HOST ? edit(section) : section)),
    apps: { testimonial_requests: { enabled, config: { sectionId } } },
  });

const sectionOf = (target: Site, lang: Site['i18n']['main'] = 'en') =>
  sectionMarkup(inEditor(target, lang), HOST);

describe('testimonials block with the app on, in the editor', () => {
  const markup = sectionOf(hosted());

  it('draws the title, the review note and labelled fields in reading order', () => {
    const order = [
      'Leave your testimonial',
      'for="testimsec1-t-author"',
      'for="testimsec1-t-role"',
      'for="testimsec1-t-text"',
      'May we show your name',
    ].map((text) => markup.indexOf(text));

    expect(order.every((index) => index > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(markup).toContain('Testimonials are reviewed before they appear on the site.');
  });

  it('asks for the name, the text and an explicit choice, and leaves the role optional', () => {
    expect(markup).toMatch(/id="testimsec1-t-author"[^>]*required/u);
    expect(markup).toMatch(/<textarea[^>]*id="testimsec1-t-text"[^>]*required/u);
    expect(markup).not.toMatch(/id="testimsec1-t-role"[^>]*required/u);
    expect(markup.match(/type="radio"/g)).toHaveLength(2);
    expect(markup).not.toMatch(/type="radio"[^>]*checked/u);
    expect(markup).toContain('Yes, you may show my name');
    expect(markup).toContain('No, I prefer to stay anonymous');
  });

  it('disables every control and draws a button that does nothing', () => {
    expectInertForm(markup);
    expect(markup).toContain('Send testimonial');
  });

  it('says in each of the 12 languages that it is a preview and names the form', () => {
    const notes = LANGUAGES.map(
      (lang) => /class="mb-contact-note">([^<]*)</u.exec(sectionOf(hosted(), lang))?.[1],
    );
    const titles = LANGUAGES.map(
      (lang) => /class="mb-testimonial-form-title">([^<]*)</u.exec(sectionOf(hosted(), lang))?.[1],
    );

    expect(notes.every(Boolean) && titles.every(Boolean)).toBe(true);
    expect(new Set(notes).size).toBe(LANGUAGES.length);
    expect(new Set(titles).size).toBe(LANGUAGES.length);
  });
});

describe('testimonials block that nobody hosts', () => {
  const manual = sectionOf(siteSchema.parse({ ...site, apps: {} }));

  it.each([
    ['the app is off', hosted(false)],
    ['the items are hidden', hosted(true, (section) => ({ ...section, hide: { itens: true } }))],
  ])('draws no form when %s', (_label, target) => {
    const markup = sectionOf(target);

    expect(markup).not.toContain('type="radio"');
    expect(markup).not.toContain('mb-testimonial-form');
  });

  it('draws the manual testimonials exactly as before, with the form only added below the list', () => {
    const withForm = sectionOf(hosted());
    const end = (text: string) => text.indexOf('</ul>') + '</ul>'.length;

    expect(manual).not.toContain('mb-testimonial-form');
    expect(withForm.slice(0, end(withForm))).toBe(manual.slice(0, end(manual)));
    expect(withForm.endsWith(manual.slice(end(manual)))).toBe(true);
  });
});

describe('styles of the form', () => {
  it('keeps a touch target of 44 pixels for each choice and a visible invalid state', () => {
    const rule = styles.slice(styles.indexOf('.mb-testimonial-choice {'));

    expect(rule.slice(0, rule.indexOf('}'))).toContain('min-height: 44px');
    expect(styles).toContain(".mb-testimonial-choice input[aria-invalid='true']");
  });

  it('lets long words break instead of widening the form', () => {
    for (const selector of ['.mb-testimonial-form {', '.mb-testimonial-choice {']) {
      const rule = styles.slice(styles.indexOf(selector));
      const body = rule.slice(0, rule.indexOf('}'));

      expect(body).toMatch(/min-width: 0|overflow-wrap: anywhere/u);
    }
  });
});
