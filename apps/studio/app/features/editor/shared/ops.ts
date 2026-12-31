import { releaseAppSection } from '@marea/apps-kit';
import { followTheme } from '@marea/effects';
import {
  appSectionIds,
  CUSTOM_STYLE_SLOTS,
  LIMITS,
  releaseOwnStyles,
  sameOwnStyles,
  sectionSchema,
  siteSchema,
  type CustomStyleKind,
  type Site,
} from '@marea/schema';
import { newSectionId, type Section } from '../../../lib/sections.ts';

export function addSection(site: Site, section: Section, afterId: string | null): Site {
  if (site.sections.length >= LIMITS.sections) return site;
  const after = site.sections.findIndex((entry) => entry.id === afterId);
  const index = after === -1 ? site.sections.length : after + 1;
  return { ...site, sections: site.sections.toSpliced(index, 0, section) };
}

const idsOf = (site: Site) =>
  new Set(
    site.sections.flatMap((section) => [
      section.id,
      ...(section.decorations ?? []).map((entry) => entry.id),
    ]),
  );

function copyOf(source: Section, id: string, taken: Set<string>): Section {
  const copy = { ...source, id };
  if (!source.decorations) return copy;
  const fresh = () => {
    let next = newSectionId();
    while (taken.has(next)) next = newSectionId();
    taken.add(next);
    return next;
  };
  return { ...copy, decorations: source.decorations.map((entry) => ({ ...entry, id: fresh() })) };
}

export function duplicateSection(site: Site, id: string, newId: string = newSectionId()): Site {
  const index = site.sections.findIndex((section) => section.id === id);
  const source = site.sections[index];
  if (!source || appSectionIds(site.apps).includes(id) || site.sections.length >= LIMITS.sections) {
    return site;
  }
  const copy = copyOf(source, newId, idsOf(site).add(newId));
  const next = { ...site, sections: site.sections.toSpliced(index + 1, 0, copy) };
  return siteSchema.safeParse(next).success ? next : site;
}

function untarget<T extends { targetSectionId?: string | undefined }>(value: T, id: string): T {
  if (value.targetSectionId !== id) return value;
  const rest = { ...value };
  delete rest.targetSectionId;
  return rest;
}

function unlinkFree<T extends Section>(section: T, id: string): T {
  const free = section.free.map((element) =>
    element.kind === 'botao' ? untarget(element, id) : element,
  );
  return free.some((element, index) => element !== section.free[index])
    ? { ...section, free }
    : section;
}

export function removeSection(site: Site, id: string): Site {
  if (!site.sections.some((section) => section.id === id)) return site;
  const sections = site.sections
    .filter((section) => section.id !== id)
    .map((entry) => {
      const section = unlinkFree(entry, id);
      if (section.type !== 'pricing') return section;
      const items = section.items.map((plan) => ({ ...plan, button: untarget(plan.button, id) }));
      return { ...section, items };
    });
  const { nav } = site;
  return {
    ...releaseAppSection(site, id),
    sections,
    nav: {
      ...nav,
      button: untarget(nav.button, id),
      links: nav.links.filter((link) => link.targetSectionId !== id),
    },
  };
}

export function moveSection(site: Site, id: string, to: number): Site {
  const from = site.sections.findIndex((section) => section.id === id);
  const target = Math.min(Math.max(to, 0), site.sections.length - 1);
  const section = site.sections[from];
  if (!section || target === from) return site;
  return { ...site, sections: site.sections.toSpliced(from, 1).toSpliced(target, 0, section) };
}

export function replaceSection(
  site: Site,
  id: string,
  update: (section: Section) => Section,
): Site {
  const sections = site.sections.map((section) => (section.id === id ? update(section) : section));
  const changed = sections.some((section, index) => section !== site.sections[index]);
  return changed ? { ...site, sections } : site;
}

export const toggleHidden = (site: Site, id: string) =>
  replaceSection(site, id, (section) => ({ ...section, hidden: !section.hidden }));

export const renameSection = (site: Site, id: string, name: string) =>
  replaceSection(site, id, (section) => {
    const renamed = sectionSchema.safeParse({ ...section, name });
    if (!renamed.success || renamed.data.name === section.name) return section;
    return { ...section, name: renamed.data.name };
  });

export function setTheme<Key extends keyof Site['theme']>(
  site: Site,
  key: Key,
  value: Site['theme'][Key],
): Site {
  const theme = releaseOwnStyles({ ...site.theme, [key]: value }, { [key]: value });
  return site.theme[key] === value && sameOwnStyles(site.theme, theme)
    ? site
    : followTheme(site, theme);
}

export function removeCustomStyle(site: Site, kind: CustomStyleKind, id: string): Site {
  const kept = site.customStyles[kind].filter((style) => style.id !== id);
  if (kept.length === site.customStyles[kind].length) return site;
  const theme = { ...site.theme };
  const slot = kind === 'backgrounds' ? undefined : CUSTOM_STYLE_SLOTS[kind];
  if (slot && theme[slot] === id) Reflect.deleteProperty(theme, slot);
  return { ...site, theme, customStyles: { ...site.customStyles, [kind]: kept } };
}

export function setFonts(
  site: Site,
  fontHeading: Site['theme']['fontHeading'],
  fontBody: Site['theme']['fontBody'],
  headingWeight: Site['theme']['headingWeight'],
): Site {
  const { theme } = site;
  return theme.fontHeading === fontHeading &&
    theme.fontBody === fontBody &&
    theme.headingWeight === headingWeight
    ? site
    : { ...site, theme: { ...theme, fontHeading, fontBody, headingWeight } };
}
