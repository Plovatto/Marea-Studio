import {
  jsonBytes,
  LIMITS,
  sectionStyleSchema,
  styleBytesTotal,
  type ElementStyle,
  type SectionStyle,
  type Site,
  type StyleGlass,
  type StyleShadow,
  type StyleTarget,
} from '@marea/schema';
import type { Section } from '../../lib/sections.ts';

export type StyleUpdate = (style: ElementStyle) => ElementStyle;

export type Refusal = 'part' | 'cross';

export type NextStyle =
  { ok: true; style: SectionStyle | undefined } | { ok: false; reason: Refusal };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function prune(value: unknown): unknown {
  if (Array.isArray(value)) {
    const list: unknown[] = value.map(prune);
    return list.length > 0 ? list : undefined;
  }
  if (!isRecord(value)) return value;
  const entries = Object.entries(value)
    .map(([key, entry]) => [key, prune(entry)] as const)
    .filter(([, entry]) => entry !== undefined);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function nextStyle(section: Section, target: StyleTarget, update: StyleUpdate): NextStyle {
  const changed = prune(update(section.style?.[target] ?? {}));
  const merged = prune({ ...section.style, [target]: changed });
  if (merged === undefined) return { ok: true, style: undefined };
  const parsed = sectionStyleSchema.safeParse(merged);
  if (parsed.success) return { ok: true, style: parsed.data };
  return { ok: false, reason: jsonBytes(changed) > LIMITS.styleElementBytes ? 'part' : 'cross' };
}

export const sameStyle = (before: SectionStyle | undefined, after: SectionStyle | undefined) =>
  JSON.stringify(before) === JSON.stringify(after);

function withStyle(section: Section, style: SectionStyle | undefined): Section {
  if (style) return { ...section, style };
  const rest = { ...section };
  Reflect.deleteProperty(rest, 'style');
  return rest;
}

export function setElementStyle(
  site: Site,
  sectionId: string,
  target: StyleTarget,
  update: StyleUpdate,
): Site {
  const section = site.sections.find((entry) => entry.id === sectionId);
  if (!section) return site;
  const next = nextStyle(section, target, update);
  if (!next.ok || sameStyle(next.style, section.style)) return site;
  const sections = site.sections.map((entry) =>
    entry === section ? withStyle(section, next.style) : entry,
  );
  const total = styleBytesTotal(sections);
  return total > LIMITS.styleBytes && total > styleBytesTotal(site.sections)
    ? site
    : { ...site, sections };
}

export const clearElementStyle = (site: Site, sectionId: string, target: StyleTarget) =>
  setElementStyle(site, sectionId, target, () => ({}));

export const NEW_GLASS: StyleGlass = {
  blur: 12,
  saturation: 140,
  tint: '#FFFFFF',
  opacity: 40,
  highlight: true,
};

export const NEW_SHADOW: StyleShadow = {
  x: 0,
  y: 4,
  blur: 8,
  spread: 0,
  color: 'rgba(0, 0, 0, 0.25)',
  inset: false,
};

export const NEW_BORDER = { width: 1, style: 'solid', color: '#FFFFFF' } as const;

export const CORNERS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const;

export const FILTERS = {
  blur: 0,
  brightness: 100,
  contrast: 100,
  saturate: 100,
  grayscale: 0,
} as const;

export const FILTER_NAMES = Object.keys(FILTERS) as (keyof typeof FILTERS)[];
