import {
  collectAllFields,
  collectFields,
  LIMITS,
  sourceHashOf,
  translationConfigSchema,
  translationTextRule,
  withTranslations,
  type Entries,
  type Language,
  type Site,
  type SourceField,
  type TranslationConfig,
  type Translations,
} from '@marea/schema';

const defaultTranslationConfig = (main: Language): TranslationConfig => ({
  languages: [main === 'en' ? 'es' : 'en'],
  switcher: 'top',
  doNotTranslate: [],
});

const fieldsOf = (site: Site): SourceField[] =>
  collectFields(site, site.apps.translation?.config.doNotTranslate ?? []);

const allFieldsOf = (site: Site): SourceField[] =>
  collectAllFields(site, site.apps.translation?.config.doNotTranslate ?? []);

const isTarget = (site: Site, language: Language) =>
  site.apps.translation?.config.languages.includes(language) === true;

const entryCount = (translations: Translations) =>
  Object.values(translations).reduce((total, entries) => total + Object.keys(entries).length, 0);

const orNothing = (translations: Translations) =>
  Object.keys(translations).length > 0 ? translations : undefined;

function withEntries(site: Site, language: Language, entries: Entries): Site {
  const next: Translations = { ...site.translations };
  if (Object.keys(entries).length > 0) next[language] = entries;
  else Reflect.deleteProperty(next, language);
  return withTranslations(site, orNothing(next));
}

export function pruneTranslations(site: Site): Site {
  const stored = site.translations;
  if (!stored) return site;
  const known = new Set(allFieldsOf(site).map((field) => field.id));
  const kept: Translations = {};
  for (const language of site.apps.translation?.config.languages ?? []) {
    const entries = Object.entries(stored[language] ?? {}).filter(([id]) => known.has(id));
    if (entries.length > 0) kept[language] = Object.fromEntries(entries);
  }
  return entryCount(kept) === entryCount(stored) &&
    Object.keys(kept).length === Object.keys(stored).length
    ? site
    : withTranslations(site, orNothing(kept));
}

export function enableTranslation(site: Site): Site {
  const current = site.apps.translation;
  if (current?.enabled) return site;
  const config = current?.config ?? defaultTranslationConfig(site.i18n.main);
  return { ...site, apps: { ...site.apps, translation: { enabled: true, config } } };
}

export function setTranslationConfig(site: Site, config: TranslationConfig): Site {
  const current = site.apps.translation;
  if (!current?.enabled) return site;
  const next = translationConfigSchema.safeParse(config);
  if (!next.success || next.data.languages.includes(site.i18n.main)) return site;
  if (JSON.stringify(next.data) === JSON.stringify(current.config)) return site;
  const apps = { ...site.apps, translation: { ...current, config: next.data } };
  return pruneTranslations({ ...site, apps });
}

export function setMainLanguage(site: Site, language: Language): Site {
  const { i18n } = site;
  if (i18n.main === language) return site;
  const overrides = { ...i18n.overrides };
  Reflect.deleteProperty(overrides, language);
  const enabled = i18n.enabled.includes(language) ? i18n.enabled : [...i18n.enabled, language];
  const moved: Site = { ...site, i18n: { ...i18n, main: language, enabled, overrides } };
  const app = moved.apps.translation;
  if (!app?.config.languages.includes(language)) return pruneTranslations(moved);
  const languages = app.config.languages.filter((target) => target !== language);
  if (languages.length > 0) {
    const apps = { ...moved.apps, translation: { ...app, config: { ...app.config, languages } } };
    return pruneTranslations({ ...moved, apps });
  }
  const apps = { ...moved.apps };
  Reflect.deleteProperty(apps, 'translation');
  return withTranslations({ ...moved, apps }, undefined);
}

export function setTranslationText(site: Site, language: Language, id: string, text: string): Site {
  if (!isTarget(site, language)) return site;
  const field = fieldsOf(site).find((candidate) => candidate.id === id);
  const parsed = translationTextRule(field?.kind ?? 'line', field?.max).safeParse(text);
  if (!field || !parsed.success) return site;
  const entries = site.translations?.[language] ?? {};
  const current = entries[id];
  const sourceHash = sourceHashOf(field.text);
  const unchanged =
    current?.text === parsed.data &&
    current.status === 'manual' &&
    current.sourceHash === sourceHash;
  if (unchanged) return site;
  if (!current && Object.keys(entries).length >= LIMITS.translationFields) return site;
  const entry = { text: parsed.data, sourceHash, status: 'manual' } as const;
  return withEntries(site, language, { ...entries, [id]: entry });
}

function review(site: Site, language: Language, only?: string): Site {
  if (!isTarget(site, language)) return site;
  const entries = site.translations?.[language];
  if (!entries) return site;
  const hashes = new Map(allFieldsOf(site).map((field) => [field.id, sourceHashOf(field.text)]));
  const next: Entries = { ...entries };
  let changed = false;
  for (const [id, entry] of Object.entries(entries)) {
    const sourceHash = hashes.get(id);
    const stale = entry.status === 'stale' || entry.sourceHash !== sourceHash;
    const human = entry.status !== 'translated';
    if (sourceHash !== undefined && human && stale && (only === undefined || only === id)) {
      next[id] = { ...entry, sourceHash, status: 'reviewed' };
      changed = true;
    }
  }
  return changed ? withEntries(site, language, next) : site;
}

export const markStillValid = (site: Site, language: Language, id: string): Site =>
  review(site, language, id);

export const reviewAll = (site: Site, language: Language): Site => review(site, language);

export function dropTranslation(site: Site, language: Language, id: string): Site {
  const entries = site.translations?.[language];
  if (!entries || !(id in entries)) return site;
  const kept = Object.fromEntries(Object.entries(entries).filter(([key]) => key !== id));
  return withEntries(site, language, kept);
}
