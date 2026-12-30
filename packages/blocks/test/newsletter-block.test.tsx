import { presetAnimation, sectionSchema, siteSchema, LANGUAGES, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { styles } from './styles-source.ts';
import { expectInertForm, faq, inEditor, sectionMarkup, site } from './fixtures.ts';

const HOSTILE = '<script>alert(1)</script><img src=x onerror=alert(1)>';

const parsed = sectionSchema.parse({
  ...faq,
  id: 'newslettr02',
  type: 'newsletter',
  content: {
    title: 'Get our news',
    button: 'Sign me up',
    consent: 'I agree to receive e-mails.',
  },
  items: [],
  hide: {},
  offsets: {},
  animation: presetAnimation('newsletter', 'padrao'),
});

if (parsed.type !== 'newsletter') throw new Error('fixture');

const list = parsed;

const withList = (section = list, enabled = true, hosted = list.id): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { mailing_list: { enabled, config: { sectionId: hosted } } },
  });

const sectionOf = (markup: string) => sectionMarkup(markup, 'newslettr02');

describe('newsletter block in the editor with the app on', () => {
  const markup = sectionOf(inEditor(withList(), 'en'));

  it('draws a labelled e-mail field and the consent box with its text', () => {
    expect(markup).toContain('for="newslettr02-email"');
    expect(markup).toContain('type="email" autoComplete="email"');
    expect(markup).toContain('for="newslettr02-consent"');
    expect(markup).toContain('type="checkbox"');
    expect(markup).toContain('I agree to receive e-mails.');
    expect(markup).toContain('data-field="consent"');
  });

  it('disables every control and draws a button that does nothing', () => {
    expectInertForm(markup);
    expect(markup).toContain('Sign me up');
  });

  it('says that it is a preview, in the page language, in all 12 languages', () => {
    const notes = LANGUAGES.map(
      (lang) =>
        /class="mb-contact-note">([^<]*)</u.exec(sectionOf(inEditor(withList(), lang)))?.[1],
    );

    expect(notes.every(Boolean)).toBe(true);
    expect(new Set(notes).size).toBe(LANGUAGES.length);
  });
});

describe('newsletter block that nobody hosts', () => {
  it.each([
    ['the app is off', withList(list, false)],
    [
      'the app is not on the site',
      siteSchema.parse({ ...site, sections: [...site.sections, list] }),
    ],
  ])('draws only the heading when %s', (_label, target) => {
    const markup = sectionOf(inEditor(target, 'en'));

    expect(markup).toContain('Get our news');
    expect(markup).not.toContain('type="email"');
    expect(markup).not.toContain('type="checkbox"');
  });

  it('draws only the heading when the form part is hidden', () => {
    const markup = sectionOf(inEditor(withList({ ...list, hide: { itens: true } }), 'en'));

    expect(markup).toContain('Get our news');
    expect(markup).not.toContain('type="email"');
  });
});

describe('texts of the owner', () => {
  it('escapes hostile text in the title, the button and the consent text', () => {
    const hostile = {
      ...list,
      content: { title: HOSTILE, button: HOSTILE.slice(0, 29), consent: HOSTILE },
    };

    const markup = sectionOf(inEditor(withList(hostile), 'en'));

    expect(markup).not.toContain('<script>');
    expect(markup).not.toContain('<img src=x');
    expect(markup).toContain('&lt;script&gt;');
  });

  it('keeps accents and emoji', () => {
    const text = 'Concordo 😀 — ação';

    const markup = sectionOf(
      inEditor(withList({ ...list, content: { ...list.content, consent: text } })),
    );

    expect(markup).toContain(text);
  });
});

describe('styles of the consent box', () => {
  it('has a row for the box and its text and a visible invalid state', () => {
    expect(styles).toContain('.mb-newsletter-consent {');
    expect(styles).toContain(".mb-newsletter-consent input[aria-invalid='true']");
  });

  it('keeps a touch target of 44 pixels', () => {
    const rule = styles.slice(styles.indexOf('.mb-newsletter-consent {'));

    expect(rule.slice(0, rule.indexOf('}'))).toContain('min-height: 44px');
  });
});
