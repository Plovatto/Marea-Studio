import { withTranslations, type Site, type Translations } from '@marea/schema';

export function adoptTranslations(translations: Translations | undefined) {
  const adopted = new WeakMap<Site, Site>();
  return (site: Site): Site => {
    const known = adopted.get(site);
    if (known) return known;
    const next = withTranslations(site, translations);
    adopted.set(site, next);
    return next;
  };
}
