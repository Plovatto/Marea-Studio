import { imageName, isPublicImageKey, languagePath, type Language, type Site } from '@marea/schema';
import { escapeHtml } from './html.ts';
import type { PageLanguages } from './languages.ts';

export const ROBOTS_PATH = '/robots.txt';
export const SITEMAP_PATH = '/sitemap.xml';

const urlOf = (address: string, path: string) => `https://${address}${path}`;

export const pathOf = (language: Language, languages: PageLanguages | undefined) =>
  languages && language !== languages.main ? languagePath(language) : '/';

export function alternateLinks(address: string, languages: PageLanguages) {
  const href = (language: Language) => urlOf(address, pathOf(language, languages));
  return [
    ...[languages.main, ...languages.public].map((language) => [language, href(language)] as const),
    ['x-default', href(languages.main)] as const,
  ];
}

const tag = (attribute: 'name' | 'property', key: string, content: string) =>
  `<meta ${attribute}="${key}" content="${escapeHtml(content)}">`;

function shareImage(site: Site, address: string, images: string | undefined) {
  const { ogImage } = site.meta;
  if (typeof ogImage !== 'string') return undefined;
  if (images !== undefined && isPublicImageKey(ogImage)) return `${images}/${ogImage}`;
  const name = imageName.safeParse(ogImage.slice(ogImage.lastIndexOf('/') + 1));
  return name.success ? urlOf(address, `/_img/${name.data}`) : undefined;
}

export function metaTags(site: Site, address: string, path: string, images?: string) {
  const { title, description, noindex } = site.meta;
  const image = shareImage(site, address, images);
  const tags = [
    ...(noindex === true ? ['<meta name="robots" content="noindex">'] : []),
    ...(description === '' ? [] : [tag('name', 'description', description)]),
    tag('property', 'og:type', 'website'),
    tag('property', 'og:url', urlOf(address, path)),
    tag('property', 'og:title', title),
    ...(description === '' ? [] : [tag('property', 'og:description', description)]),
    ...(image === undefined ? [] : [tag('property', 'og:image', image)]),
    tag('name', 'twitter:card', image === undefined ? 'summary' : 'summary_large_image'),
    tag('name', 'twitter:title', title),
    ...(description === '' ? [] : [tag('name', 'twitter:description', description)]),
    ...(image === undefined ? [] : [tag('name', 'twitter:image', image)]),
  ];
  return tags.join('');
}

export function robotsTxt(address: string, indexable: boolean) {
  const lines = ['User-agent: *', 'Disallow: /admin'];
  if (indexable) lines.push(`Sitemap: ${urlOf(address, SITEMAP_PATH)}`);
  return `${lines.join('\n')}\n`;
}

export function sitemapXml(address: string, languages: PageLanguages | undefined, modified: Date) {
  const lastmod = `<lastmod>${modified.toISOString().slice(0, 10)}</lastmod>`;
  const alternates = languages
    ? alternateLinks(address, languages)
        .map(
          ([hreflang, href]) =>
            `<xhtml:link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(href)}"/>`,
        )
        .join('')
    : '';
  const paths = languages
    ? [languages.main, ...languages.public].map((language) => pathOf(language, languages))
    : ['/'];
  const entries = paths
    .map(
      (path) => `<url><loc>${escapeHtml(urlOf(address, path))}</loc>${lastmod}${alternates}</url>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries}</urlset>\n`;
}
