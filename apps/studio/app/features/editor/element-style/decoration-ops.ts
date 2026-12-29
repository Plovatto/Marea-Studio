import type { Site } from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import { replaceSection } from '../shared/index.ts';

function withList(section: Section, list: NonNullable<Section['decorations']>): Section {
  if (list.length > 0) return { ...section, decorations: list };
  const rest = { ...section };
  Reflect.deleteProperty(rest, 'decorations');
  return rest;
}

export function removeDecoration(site: Site, sectionId: string, id: string): Site {
  return replaceSection(site, sectionId, (section) => {
    const list = section.decorations ?? [];
    return list.some((entry) => entry.id === id)
      ? withList(
          section,
          list.filter((entry) => entry.id !== id),
        )
      : section;
  });
}

export function moveDecoration(site: Site, sectionId: string, id: string, to: number): Site {
  return replaceSection(site, sectionId, (section) => {
    const list = section.decorations ?? [];
    const from = list.findIndex((entry) => entry.id === id);
    const entry = list[from];
    const target = Math.min(Math.max(to, 0), list.length - 1);
    if (!entry || target === from) return section;
    return withList(section, list.toSpliced(from, 1).toSpliced(target, 0, entry));
  });
}

export function visibleAbove(site: Site, id: string): Section | undefined {
  const visible = site.sections.filter((section) => !section.hidden);
  const index = visible.findIndex((section) => section.id === id);
  return index > 0 ? visible[index - 1] : undefined;
}
