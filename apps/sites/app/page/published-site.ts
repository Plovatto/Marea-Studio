import {
  hasOnlyKeys,
  isRecord,
  LANGUAGES,
  LIMITS,
  SITE_VERSION,
  siteSchema,
  type Site,
} from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { checkedLanguagePage } from './language-values.ts';

const INVALID = 'invalid published page';

const SITE_KEYS = Object.keys(siteSchema.shape);

const META_KEYS = Object.keys(siteSchema.shape.meta.shape);

const hasLanguage = (i18n: unknown) =>
  isRecord(i18n) && LANGUAGES.some((language) => language === i18n.main);

export function checkedPage(value: unknown): Site {
  if (!isRecord(value) || !hasOnlyKeys(value, SITE_KEYS)) throw new Error(INVALID);
  const { meta, nav, apps, i18n } = value;
  if (!isRecord(meta) || !hasOnlyKeys(meta, META_KEYS) || typeof meta.title !== 'string') {
    throw new Error(INVALID);
  }
  if (!isRecord(nav) || !isRecord(apps) || !hasLanguage(i18n)) throw new Error(INVALID);
  return checkedLanguagePage(value) as Site;
}

export function readPublishedSite(json: string): Site {
  if (json.length > LIMITS.siteBytes) throw new Error(INVALID);
  const value: unknown = JSON.parse(json);
  if (isRecord(value) && value.schemaVersion === SITE_VERSION) return checkedPage(value);
  return migrate(value);
}
