import {
  hasKeyList,
  isRecord,
  LANGUAGES,
  LIMITS,
  PAGE_KEYS,
  SECTION_KEYS,
  SITE_VERSION,
  type Site,
} from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { checkedLanguagePage, INVALID } from './language-values.ts';

const NESTED_PARTS = ['meta', 'theme', 'nav', 'i18n', 'customStyles'] as const;

const hasLanguage = (i18n: unknown) =>
  isRecord(i18n) && LANGUAGES.some((language) => language === i18n.main);

const hasTitle = (meta: unknown) => isRecord(meta) && typeof meta.title === 'string';

function partsHold(page: Record<string, unknown>) {
  return NESTED_PARTS.every((name) => {
    const part = page[name];
    return isRecord(part) && hasKeyList(part, PAGE_KEYS[name]);
  });
}

function sectionHolds(section: unknown) {
  if (!isRecord(section) || typeof section.type !== 'string') return false;
  const keys = SECTION_KEYS.get(section.type);
  return (
    keys !== undefined &&
    hasKeyList(section, keys.section) &&
    isRecord(section.content) &&
    hasKeyList(section.content, keys.content) &&
    Array.isArray(section.items)
  );
}

export function checkedPage(value: unknown): Site {
  if (!isRecord(value) || !hasKeyList(value, PAGE_KEYS.site) || !partsHold(value)) {
    throw new Error(INVALID);
  }
  const { meta, apps, i18n, sections } = value;
  if (!hasTitle(meta) || !isRecord(apps) || !hasLanguage(i18n)) throw new Error(INVALID);
  if (!Array.isArray(sections) || !sections.every(sectionHolds)) throw new Error(INVALID);
  return checkedLanguagePage(value) as Site;
}

export function readPublishedText(object: { size: number; text(): Promise<string> }) {
  if (object.size > LIMITS.siteBytes) throw new Error(INVALID);
  return object.text();
}

export function parsePublished(json: string): unknown {
  if (json.length > LIMITS.siteBytes) throw new Error(INVALID);
  return JSON.parse(json);
}

export function readPublishedSite(json: string): Site {
  const value = parsePublished(json);
  if (isRecord(value) && value.schemaVersion === SITE_VERSION) return checkedPage(value);
  return migrate(value);
}
