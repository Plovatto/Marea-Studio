import { LANGUAGES, siteSchema, type Site } from '@marea/schema';
import { expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import example from '../../schema/examples/basic-site.json';
import { orderedPartTexts, styles } from './styles-source.ts';
import { renderSite, type EditorView } from '../src/index.ts';

type Section = Site['sections'][number];

export const site = siteSchema.parse(example);

const selectorsOf = (head: string) => head.split(',').map((part) => part.trim());

function blockEnd(css: string, open: number) {
  let depth = 1;
  let end = open + 1;
  while (depth > 0 && end < css.length) {
    if (css[end] === '{') depth += 1;
    if (css[end] === '}') depth -= 1;
    end += 1;
  }
  return end;
}

function rulesOf(selector: string, css = styles) {
  const found: string[] = [];
  let ruleStart = 0;
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index];
    if (char === '{') {
      const head = css.slice(ruleStart, index);
      if (selectorsOf(head).includes(selector)) {
        found.push(`${head.trim()} {${css.slice(index + 1, blockEnd(css, index))}`);
      }
      ruleStart = index + 1;
    } else if (char === '}' || char === ';') {
      ruleStart = index + 1;
    }
  }
  return found;
}

export function partIndexOf(selector: string) {
  const index = orderedPartTexts.findIndex((text) => rulesOf(selector, text).length > 0);
  if (index === -1) throw new Error(`no stylesheet part has a rule for ${selector}`);
  return index;
}

export const rule = (selector: string) => rulesOf(selector)[0] ?? '';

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
