import { firstPaintOf } from '@marea/blocks/first-paint';
import type { Site } from '@marea/schema';
import { escapeHtml } from './html.ts';

export const STYLE_HASH_HEADER = 'x-mb-style-hash';

const OPEN = '<style data-first-paint>';
const CLOSE = '</style>';
const PROPERTY = /^(?:--mb-[a-z0-9-]+|background|color)$/u;
const SAFE_VALUE = /^[\w#(),.%'\s-]{1,400}$/u;
const FORBIDDEN_VALUE = /url|expression|import|var\(--(?!marea-cjk|mb-)/iu;
const HASH_VALUE = /^'sha256-[A-Za-z0-9+/]{43}='$/u;

export const isStyleHash = (value: string) => HASH_VALUE.test(value);

function rule(selector: string, style: object) {
  const declarations = Object.entries(style)
    .filter(
      (entry): entry is [string, string | number] =>
        typeof entry[1] === 'string' || typeof entry[1] === 'number',
    )
    .map(([name, value]) => [name, String(value)] as const)
    .filter(
      ([name, value]) =>
        PROPERTY.test(name) && SAFE_VALUE.test(value) && !FORBIDDEN_VALUE.test(value),
    )
    .map(([name, value]) => `${name}:${value}`);
  return `${selector}{${declarations.join(';')}}`;
}

const attributes = (values: Readonly<Record<string, string | undefined>>) =>
  Object.entries(values)
    .flatMap(([name, value]) => (value === undefined ? [] : [` ${name}="${escapeHtml(value)}"`]))
    .join('');

const element = (tag: string, className: string, text: string | undefined) =>
  text === undefined ? '' : `<${tag} class="${className}">${escapeHtml(text)}</${tag}>`;

export function firstText(site: Pick<Site, 'sections' | 'theme' | 'nav'>) {
  const paint = firstPaintOf(site);
  if (paint === undefined) return '';
  const css = `${rule('[data-first-paint="site"]', paint.siteStyle)}${rule('[data-first-paint="section"]', paint.sectionStyle)}`;
  const stack = `${element('span', 'mb-eyebrow', paint.eyebrow)}${element('h1', 'mb-title', paint.title)}${element('p', 'mb-lead', paint.lead)}`;
  return (
    `${OPEN}${css}${CLOSE}` +
    `<div class="mb-site" data-first-paint="site"${attributes(paint.site)}>` +
    `<section class="mb-section" data-first-paint="section"${attributes(paint.section)}>` +
    `<div class="mb-inner"><div class="mb-hero"><div class="mb-stack">${stack}</div></div></div></section></div>`
  );
}

export async function firstTextHash(html: string) {
  const start = html.indexOf(OPEN);
  if (start < 0) return undefined;
  const from = start + OPEN.length;
  const css = html.slice(from, html.indexOf(CLOSE, from));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(css));
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
}
