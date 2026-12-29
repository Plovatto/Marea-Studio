import { pruneTranslations } from '@marea/apps-kit';
import {
  LANGUAGES,
  withTranslations,
  type Entries,
  type Site,
  type TranslationEntry,
  type Translations,
} from '@marea/schema';

const same = (left: TranslationEntry | undefined, right: TranslationEntry | undefined) =>
  left?.text === right?.text &&
  left?.status === right?.status &&
  left?.sourceHash === right?.sourceHash;

function mergeEntries(local: Entries = {}, sent: Entries = {}, server: Entries = {}): Entries {
  const merged: Entries = {};
  for (const id of new Set([...Object.keys(local), ...Object.keys(server)])) {
    const entry = same(local[id], sent[id]) ? server[id] : local[id];
    if (entry) merged[id] = entry;
  }
  return merged;
}

export function adoptTranslations(server: Translations | undefined, sent: Site) {
  const adopted = new WeakMap<Site, Site>();
  return (site: Site): Site => {
    const known = adopted.get(site);
    if (known) return known;
    const merged: Translations = {};
    for (const language of LANGUAGES) {
      const entries = mergeEntries(
        site.translations?.[language],
        sent.translations?.[language],
        server?.[language],
      );
      if (Object.keys(entries).length > 0) merged[language] = entries;
    }
    const next = pruneTranslations(
      withTranslations(site, Object.keys(merged).length > 0 ? merged : undefined),
    );
    adopted.set(site, next);
    return next;
  };
}
