import { LANGUAGES, siteSchema, type Site } from '@marea/schema';
import { expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import example from '../../schema/examples/basic-site.json';
import { renderSite, type EditorView } from '../src/index.ts';
import styles from '../src/styles.css?raw';

type Section = Site['sections'][number];

export const site = siteSchema.parse(example);

export const rule = (selector: string) => {
  const start = styles.indexOf(`${selector} {`);
  return start === -1 ? '' : styles.slice(start, styles.indexOf('\n}\n', start));
};

function find<T extends Section['type']>(type: T) {
  const found = site.sections.find((entry) => entry.type === type);
  if (!found) throw new Error(`the example site has no ${type} section`);
  return found as Extract<Section, { type: T }>;
}

export const hero = find('hero');
export const cta = find('cta');
export const benefits = find('benefits');
export const steps = find('how_it_works');
export const pricing = find('pricing');
export const faq = find('faq');
export const tiltCards = find('tilt_cards');
export const cardStack = find('card_stack');
export const cardFan = find('card_fan');
export const carousel = find('carousel');
export const scratchCard = find('scratch_card');
export const prizeWheel = find('prize_wheel');
export const gravityTags = find('gravity_tags');
export const beforeAfter = find('before_after');
export const countdown = find('countdown');

const HEADER = /<header class="mb-header".*?<\/header>/su;

export const html = (sections: Section[], theme: Partial<Site['theme']> = {}) =>
  renderToStaticMarkup(
    renderSite({ ...site, theme: { ...site.theme, ...theme }, sections }, 'pt-BR'),
  ).replace(HEADER, '');

export const withNav = (
  nav: Partial<Site['nav']>,
  sections: Section[] = site.sections,
  theme: Partial<Site['theme']> = {},
) =>
  renderToStaticMarkup(
    renderSite(
      {
        ...site,
        theme: { ...site.theme, ...theme },
        nav: { ...site.nav, ...nav },
        sections,
      },
      'pt-BR',
    ),
  );

const EDITOR: EditorView = { selectedId: null, picked: null };

export const inEditor = (target: Site, lang: Site['i18n']['main'] = 'pt-BR') =>
  renderToStaticMarkup(renderSite(target, lang, EDITOR));

export const sectionMarkup = (markup: string, id: string) => {
  const start = markup.indexOf(`<section id="${id}"`);
  return start === -1 ? '' : markup.slice(start, markup.indexOf('</section>', start));
};

export function expectInertForm(markup: string) {
  expect(markup).toContain('<fieldset class="mb-contact-fields" disabled="">');
  expect(markup).not.toContain('<form');
  expect(markup).not.toContain('type="submit"');
  expect(markup).not.toContain('action=');
}

export const previewNotes = (render: (lang: Site['i18n']['main']) => string) =>
  LANGUAGES.map((lang) => /class="mb-contact-note">([^<]*)</u.exec(render(lang))?.[1]);

export function expectEscaped(markup: string) {
  expect(markup).not.toContain('<script>');
  expect(markup).not.toContain('<img src=x');
  expect(markup).toContain('&lt;script&gt;');
}
