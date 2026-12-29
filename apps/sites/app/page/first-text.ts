import { firstPaintOf } from '@marea/blocks/first-paint';
import type { Site } from '@marea/schema';
import { escapeHtml } from './html.ts';

const declarations = (style: object) =>
  Object.entries(style)
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([name, value]) => `${name}:${String(value)}`)
    .join(';');

const element = (tag: string, className: string, text: string | undefined) =>
  text === undefined ? '' : `<${tag} class="${className}">${escapeHtml(text)}</${tag}>`;

export function firstText(site: Pick<Site, 'sections' | 'theme'>) {
  const paint = firstPaintOf(site);
  if (paint === undefined) return '';
  const { section } = paint;
  const stack = `${element('h1', 'mb-title', paint.title)}${element('p', 'mb-lead', paint.lead)}`;
  return (
    `<div class="mb-site" data-title-case="${escapeHtml(paint.titleCase)}" style="${escapeHtml(declarations(paint.siteStyle))}">` +
    `<section class="mb-section" data-type="${section.type}" data-variant="${escapeHtml(section.variant)}" data-show="${escapeHtml(section.show)}" data-padding="${escapeHtml(section.padding)}" data-align="${section.align}" style="${escapeHtml(declarations(paint.sectionStyle))}">` +
    `<div class="mb-hero"><div class="mb-stack">${stack}</div></div></section></div>`
  );
}
