import { isObjectLike } from './fields.ts';
import type { Site } from './site.ts';
import { collectFields, type SourceField } from './translation-fields.ts';
import { withTranslations, type Language } from './translation-merge.ts';
import { entryCounts } from './translation-sync.ts';

type Step = string | number;

const isContainer = (node: unknown): node is object => typeof node === 'object' && node !== null;

const copyOf = (node: object): object =>
  Array.isArray(node) ? [...(node as unknown[])] : { ...node };

function write(
  node: unknown,
  path: readonly Step[],
  text: string,
  owned: WeakSet<object>,
): unknown {
  const [head, ...rest] = path;
  if (head === undefined) return text;
  if (!isContainer(node) || !Reflect.has(node, head)) return node;
  const copy = owned.has(node) ? node : copyOf(node);
  owned.add(copy);
  Reflect.set(copy, head, write(Reflect.get(copy, head), rest, text, owned));
  return copy;
}

function indexOfId(list: unknown, id: string | undefined) {
  return Array.isArray(list)
    ? (list as unknown[]).findIndex((value) => isObjectLike(value) && value.id === id)
    : -1;
}

function pathOf(site: Site, sections: ReadonlyMap<string, number>, id: string): Step[] | undefined {
  const parts = id.split('.');
  const [scope, sectionId = '', bucket = '', ...rest] = parts;
  if (scope !== 's') return parts;
  const index = sections.get(sectionId);
  const section = index === undefined ? undefined : site.sections[index];
  if (index === undefined || section === undefined) return undefined;
  if (bucket === 'c') return ['sections', index, 'content', ...rest];
  const [ownerId, ...path] = rest;
  const key = bucket === 'i' ? 'items' : 'free';
  const owner = indexOfId(section[key], ownerId);
  return owner < 0 ? undefined : ['sections', index, key, owner, ...path];
}

export function translatedSite(
  site: Site,
  language: Language,
  fields: readonly SourceField[] = collectFields(
    site,
    site.apps.translation?.config.doNotTranslate ?? [],
  ),
): Site {
  const entries = site.translations?.[language] ?? {};
  const sections = new Map(site.sections.map((section, index) => [section.id, index]));
  const owned = new WeakSet<object>();
  let translated: unknown = site;
  for (const field of fields) {
    const entry = entries[field.id];
    const path =
      entry !== undefined && entryCounts(entry, field.text)
        ? pathOf(site, sections, field.id)
        : undefined;
    if (entry !== undefined && path !== undefined) {
      translated = write(translated, path, entry.text, owned);
    }
  }
  const result = translated as Site;
  return { ...result, i18n: { ...result.i18n, main: language, enabled: [language] } };
}

const withoutTranslationApp = (apps: Site['apps']) =>
  Object.fromEntries(Object.entries(apps).filter(([id]) => id !== 'translation')) as Site['apps'];

export function languagePage(
  site: Site,
  language: Language,
  fields?: readonly SourceField[],
): Site {
  const page = withTranslations(translatedSite(site, language, fields), undefined);
  return {
    ...page,
    i18n: { ...page.i18n, overrides: {} },
    apps: withoutTranslationApp(page.apps),
  };
}
