import { preloadFont } from '@marea/blocks/fonts';
import { createTranslator, sites, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import stylesUrl from '../../client/site.css?url';
import mareUrl from '../../client/mare.ts?worker&url';
import clientUrl from '../../client/site.tsx?worker&url';
import { escapeHtml, htmlDocument, jsonForScript } from './html.ts';

const t = createTranslator(sites);
const stylesheet = (href: string) => `<link rel="stylesheet" href="${escapeHtml(href)}">`;
const preloadLink = (href: string) =>
  `<link rel="preload" href="${escapeHtml(href)}" as="font" type="font/woff2" crossorigin>`;

function fontLinks({ theme }: Site) {
  const families = [...new Set([theme.fontHeading, theme.fontBody])];
  const query = new URLSearchParams(families.map((family) => ['family', family]));
  const preload = preloadFont(theme);
  const hint = preload ? preloadLink(preload) : '';
  const href = `/_fonts.css?${query.toString()}`;
  return `${hint}${stylesheet(href)}`;
}

function meta(site: Site, address: string) {
  const { title, description } = site.meta;
  const properties = [
    ['og:type', 'website'],
    ['og:url', `https://${address}/`],
    ['og:title', title],
    ['og:description', description],
  ] as const;
  return [
    `<meta name="description" content="${escapeHtml(description)}">`,
    ...properties.map(
      ([property, content]) => `<meta property="${property}" content="${escapeHtml(content)}">`,
    ),
  ].join('');
}

export function sitePage(json: string, address: string) {
  const site = migrate(JSON.parse(json));
  const lang = site.i18n.main;
  const script = `<script type="module" src="${escapeHtml(clientUrl)}"></script>`;
  const noscript = escapeHtml(t(lang, 'noscript'));
  const data = jsonForScript(JSON.stringify(site));
  return htmlDocument({
    lang,
    title: site.meta.title,
    head: `${meta(site, address)}${stylesheet(stylesUrl)}${fontLinks(site)}${script}`,
    body: `<noscript><p class="page-message">${noscript}</p></noscript><div id="root" data-mare="${escapeHtml(mareUrl)}"></div><script type="application/json" id="site-data">${data}</script>`,
  });
}

export function messagePage(locale: Locale, kind: 'notFound' | 'error') {
  const title = t(locale, `${kind}.title`);
  const body = escapeHtml(t(locale, `${kind}.body`));
  return htmlDocument({
    lang: locale,
    title,
    head: `<meta name="robots" content="noindex">${stylesheet(stylesUrl)}`,
    body: `<main class="page-message"><p class="page-brand">Marea Studio</p><h1>${escapeHtml(title)}</h1><p>${body}</p></main>`,
  });
}
