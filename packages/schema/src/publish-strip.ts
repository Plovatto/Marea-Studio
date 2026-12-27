import {
  HOSTED_APP_IDS,
  hostsLiveForm,
  isAppOnlyApp,
  isDeadAppSection,
  isStandingFormApp,
} from './apps.ts';
import { LANGUAGES } from './enums.ts';
import { withoutOrphanOffsets } from './offsets.ts';
import { SECTION_PARTS } from './section.ts';
import type { Site } from './site.ts';
import type { Translations } from './translation.ts';

interface Targeted {
  targetSectionId?: string | undefined;
}

const isGone = (gone: ReadonlySet<string>, button: Targeted) =>
  button.targetSectionId !== undefined && gone.has(button.targetSectionId);

function clearTarget<T extends Targeted>(button: T, gone: ReadonlySet<string>): T {
  if (!isGone(gone, button)) return button;
  return Object.fromEntries(
    Object.entries(button).filter(([key]) => key !== 'targetSectionId'),
  ) as T;
}

const unusedApps = (site: Site): ReadonlySet<string> =>
  new Set(
    Object.entries(site.apps)
      .filter(([app, entry]) => {
        if (entry === undefined) return false;
        if (isAppOnlyApp(app) && !entry.enabled) return true;
        return isStandingFormApp(app) && !hostsLiveForm(site, app);
      })
      .map(([app]) => app),
  );

const hostedBy = (site: Site, gone: ReadonlySet<string>): ReadonlySet<string> =>
  new Set(
    HOSTED_APP_IDS.filter((app) => {
      const entry = site.apps[app];
      return entry !== undefined && gone.has(entry.config.sectionId);
    }),
  );

function withoutTranslationsOf(
  translations: Translations,
  gone: ReadonlySet<string>,
): Translations | undefined {
  const prefixes = [...gone].map((id) => `s.${id}.`);
  const kept: Translations = {};
  for (const language of LANGUAGES) {
    const entries = translations[language];
    if (entries === undefined) continue;
    const rest = Object.fromEntries(
      Object.entries(entries).filter(
        ([field]) => !prefixes.some((prefix) => field.startsWith(prefix)),
      ),
    );
    if (Object.keys(rest).length > 0) kept[language] = rest;
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

function withoutSections(site: Site, gone: ReadonlySet<string>, unused: ReadonlySet<string>): Site {
  return {
    ...site,
    apps: Object.fromEntries(Object.entries(site.apps).filter(([app]) => !unused.has(app))),
    nav: {
      ...site.nav,
      button: clearTarget(site.nav.button, gone),
      links: site.nav.links.filter((link) => !isGone(gone, link)),
    },
    sections: site.sections
      .filter((section) => !gone.has(section.id))
      .map((section) => {
        const free = section.free.filter(
          (element) => element.kind !== 'botao' || !isGone(gone, element),
        );
        return section.type === 'pricing'
          ? {
              ...section,
              free,
              items: section.items.map((plan) => ({
                ...plan,
                button: clearTarget(plan.button, gone),
              })),
            }
          : { ...section, free };
      }),
    ...(site.translations === undefined
      ? {}
      : { translations: withoutTranslationsOf(site.translations, gone) }),
  };
}

export function withoutDeadAppSections(site: Site): Site {
  const dead = site.sections.filter((section) => isDeadAppSection(site.apps, section));
  const unused = unusedApps(site);
  if (dead.length === 0 && unused.size === 0) return site;
  return withoutSections(site, new Set(dead.map((section) => section.id)), unused);
}

function withoutHiddenSections(site: Site): Site {
  const hidden = new Set(
    site.sections.filter((section) => section.hidden).map((section) => section.id),
  );
  return hidden.size === 0 ? site : withoutSections(site, hidden, hostedBy(site, hidden));
}

function withoutPurpose(meta: Site['meta']): Site['meta'] {
  const rest = { ...meta };
  delete rest.goals;
  delete rest.vibe;
  return rest;
}

export const publishedSite = (site: Site): Site => {
  const live = withoutHiddenSections(withoutDeadAppSections(site));
  return {
    ...live,
    meta: withoutPurpose(live.meta),
    sections: live.sections.map((section) =>
      withoutOrphanOffsets(section, SECTION_PARTS[section.type] ?? []),
    ),
  };
};
