import { isRecord } from './fields.ts';
import type { Site } from './site.ts';
import { collectFields } from './translation-fields.ts';
import { withTranslations, type Language } from './translation-merge.ts';
import { entryCounts } from './translation-sync.ts';

type Section = Site['sections'][number];

function setAt(node: unknown, path: readonly string[], text: string): unknown {
  const [head, ...rest] = path;
  if (head === undefined) return text;
  if (Array.isArray(node)) {
    return node.map((value: unknown, index) =>
      index === Number(head) ? setAt(value, rest, text) : value,
    );
  }
  return isRecord(node) ? { ...node, [head]: setAt(node[head], rest, text) } : node;
}

function placeInSection(section: Section, bucket: string, rest: string[], text: string): Section {
  if (bucket === 'c') return { ...section, content: setAt(section.content, rest, text) } as Section;
  const key = bucket === 'i' ? 'items' : 'free';
  const [ownerId, ...path] = rest;
  const entries: readonly { id: string }[] = section[key];
  const next = entries.map((entry) => (entry.id === ownerId ? setAt(entry, path, text) : entry));
  return { ...section, [key]: next };
}

function place(site: Site, id: string, text: string): Site {
  const parts = id.split('.');
  const [scope, sectionId, bucket = '', ...rest] = parts;
  if (scope !== 's') return setAt(site, parts, text) as Site;
  const sections = site.sections.map((section) =>
    section.id === sectionId ? placeInSection(section, bucket, rest, text) : section,
  );
  return { ...site, sections };
}

export function translatedSite(site: Site, language: Language): Site {
  const entries = site.translations?.[language] ?? {};
  const fields = collectFields(site, site.apps.translation?.config.doNotTranslate ?? []);
  const translated = fields.reduce((current, field) => {
    const entry = entries[field.id];
    return entry !== undefined && entryCounts(entry, field.text)
      ? place(current, field.id, entry.text)
      : current;
  }, site);
  return { ...translated, i18n: { ...translated.i18n, main: language, enabled: [language] } };
}

const withoutTranslationApp = (apps: Site['apps']) =>
  Object.fromEntries(Object.entries(apps).filter(([id]) => id !== 'translation')) as Site['apps'];

export function languagePage(site: Site, language: Language): Site {
  const page = withTranslations(translatedSite(site, language), undefined);
  return {
    ...page,
    i18n: { ...page.i18n, overrides: {} },
    apps: withoutTranslationApp(page.apps),
  };
}
