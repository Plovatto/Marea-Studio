import { hostsSection } from './apps.ts';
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

const withoutContactApp = (apps: Site['apps']) =>
  Object.fromEntries(
    Object.entries(apps).filter(([app]) => app !== 'contact_form'),
  ) as Site['apps'];

export function withoutDeadContact(site: Site): Site {
  const { apps } = site;
  const dead = site.sections.filter(
    (section) => section.type === 'contact' && !hostsSection(apps, 'contact_form', section.id),
  );
  const idle = apps.contact_form !== undefined && !apps.contact_form.enabled;
  if (dead.length === 0 && !idle) return site;
  const gone = new Set(dead.map((section) => section.id));
  return {
    ...site,
    apps: idle ? withoutContactApp(apps) : apps,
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
