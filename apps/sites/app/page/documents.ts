import { preloadFont } from '@marea/blocks/fonts';
import { createTranslator, LOCALE_NAMES, siteMessagesOf, sites, type Locale } from '@marea/i18n';
import {
  CHECK_META,
  LANGUAGES,
  siteNeedsVisitorCheck,
  type Site,
  type SwitcherView,
} from '@marea/schema';
import { isKnownVersion, isNewer, migrate, SiteError } from '@marea/schema/migrations';
import stylesUrl from '../../client/site.css?url';
import mareUrl from '../../client/mare.ts?worker&url';
import clientUrl from '../../client/site.tsx?worker&url';
import { escapeHtml, htmlDocument, jsonForScript } from './html.ts';
import type { PageLanguages } from './languages.ts';
import { partLinks } from './parts.ts';
import { alternateLinks, metaTags, pathOf } from './seo.ts';

const t = createTranslator(sites);

export const CHECK_HEADER = 'x-mb-check';

const clientDirectory = clientUrl.slice(0, clientUrl.lastIndexOf('/') + 1);

const texts = new Map<Locale, string>();

function textsOf(locale: Locale) {
  const known = texts.get(locale);
  if (known !== undefined) return known;
  const json = jsonForScript(JSON.stringify(siteMessagesOf(locale)));
  texts.set(locale, json);
  return json;
}

const CHECK_TAG = `<meta name="${CHECK_META}" content="`;

const checkMeta = (frame: string) => `${CHECK_TAG}${escapeHtml(frame)}">`;

export const hasCheckFrame = (html: string) => html.includes(CHECK_TAG);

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

const alternates = (address: string, languages: PageLanguages) =>
  alternateLinks(address, languages)
    .map(
      ([hreflang, href]) =>
        `<link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(href)}">`,
    )
    .join('');

function switcherView(site: Site, languages: PageLanguages): SwitcherView {
  const current = site.i18n.main;
  return {
    position: languages.position,
    label: t(current, 'switcher.label'),
    current,
    items: [languages.main, ...languages.public].map((language) => ({
      language,
      name: LOCALE_NAMES[language],
      href: pathOf(language, languages),
    })),
  };
}

const imagesAttribute = (images: string | undefined) =>
  images === undefined ? '' : ` data-images="${escapeHtml(images)}"`;

function page(
  site: Site,
  address: string,
  languages: PageLanguages | undefined,
  frame: string | undefined,
  images: string | undefined,
) {
  const lang = site.i18n.main;
  const path = pathOf(lang, languages);
  const multilingual = languages !== undefined && languages.public.length > 0;
  const script = `<script type="module" src="${escapeHtml(clientUrl)}"></script>`;
  const noscript = escapeHtml(t(lang, 'noscript'));
  const data = jsonForScript(JSON.stringify(site));
  const check = frame !== undefined && siteNeedsVisitorCheck(site.apps) ? checkMeta(frame) : '';
  const canonical = `<link rel="canonical" href="https://${escapeHtml(address)}${path}">`;
  const links = multilingual ? alternates(address, languages) : '';
  const view = multilingual
    ? `<script type="application/json" id="site-languages">${jsonForScript(JSON.stringify(switcherView(site, languages)))}</script>`
    : '';
  return htmlDocument({
    lang,
    title: site.meta.title,
    head: `${metaTags(site, address, path, images)}${check}${canonical}${links}${stylesheet(stylesUrl)}${fontLinks(site)}${partLinks(site, clientDirectory)}${script}`,
    body: `<noscript><p class="page-message">${noscript}</p></noscript><div id="root" data-mare="${escapeHtml(mareUrl)}"${imagesAttribute(images)}></div><script type="application/json" id="site-data">${data}</script><script type="application/json" id="site-texts">${textsOf(lang)}</script>${view}`,
  });
}

export const sitePage = (
  json: string,
  address: string,
  languages?: PageLanguages,
  frame?: string,
  images?: string,
) => page(migrate(JSON.parse(json)), address, languages, frame, images);

function hasPageLanguage(value: unknown): boolean {
  const i18n: unknown =
    typeof value === 'object' && value !== null ? Reflect.get(value, 'i18n') : undefined;
  const main: unknown =
    typeof i18n === 'object' && i18n !== null ? Reflect.get(i18n, 'main') : undefined;
  return LANGUAGES.some((language) => language === main);
}

export function translatedPage(
  json: string,
  address: string,
  languages: PageLanguages,
  frame?: string,
  images?: string,
) {
  const value = JSON.parse(json) as Partial<Site> | null;
  if (isNewer(value?.schemaVersion)) throw new SiteError('NEWER_VERSION');
  if (!isKnownVersion(value?.schemaVersion)) throw new Error('invalid language page');
  if (!hasPageLanguage(value)) throw new Error('invalid language page');
  return page(value as Site, address, languages, frame, images);
}

export function messagePage(locale: Locale, kind: 'notFound' | 'error' | 'unavailable') {
  const title = t(locale, `${kind}.title`);
  const body = escapeHtml(t(locale, `${kind}.body`));
  return htmlDocument({
    lang: locale,
    title,
    head: `<meta name="robots" content="noindex">${stylesheet(stylesUrl)}`,
    body: `<main class="page-message"><p class="page-brand">Marea Studio</p><h1>${escapeHtml(title)}</h1><p>${body}</p></main>`,
  });
}
