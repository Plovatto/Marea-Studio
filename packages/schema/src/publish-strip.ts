import { hostsLiveForm, isAppOnlyApp, isDeadAppSection, isStandingFormApp } from './apps.ts';
import { withoutOrphanOffsets } from './offsets.ts';
import { SECTION_PARTS } from './section.ts';
import type { Site } from './site.ts';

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

export function withoutDeadAppSections(site: Site): Site {
  const { apps } = site;
  const dead = site.sections.filter((section) => isDeadAppSection(apps, section));
  const unused = unusedApps(site);
  if (dead.length === 0 && unused.size === 0) return site;
  const gone = new Set(dead.map((section) => section.id));
  return {
    ...site,
    apps: Object.fromEntries(Object.entries(apps).filter(([app]) => !unused.has(app))),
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
  };
}

function withoutPurpose(meta: Site['meta']): Site['meta'] {
  const rest = { ...meta };
  delete rest.goals;
  delete rest.vibe;
  return rest;
}

export const publishedSite = (site: Site): Site => {
  const live = withoutDeadAppSections(site);
  return {
    ...live,
    meta: withoutPurpose(live.meta),
    sections: live.sections.map((section) =>
      withoutOrphanOffsets(section, SECTION_PARTS[section.type] ?? []),
    ),
  };
};
