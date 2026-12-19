import { createTranslator, templates, type Locale } from '@marea/i18n';
import { freeForm, LIMITS, siteSchema, type FreeKind, type Site } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import { editSection } from './items.ts';
import { newSectionId } from './ops.ts';

const say = createTranslator(templates);

export type Free = Section['free'][number];
export type FreeOf<Kind extends FreeKind> = Extract<Free, { kind: Kind }>;

export interface FreeRef {
  sectionId: string;
  id: string;
}

export interface FreeSpot {
  x: number;
  y: number;
}

export type FreeRefusal = 'section' | 'site';

const PLACE_SPOT: FreeSpot = { x: 580, y: 70 };
const DUPLICATE_SHIFT: FreeSpot = { x: 40, y: 24 };
const DUPLICATE_MAX_X = 900;

const WIDTHS = {
  imagem: 260,
  texto: 320,
  botao: 190,
  selo: 118,
  forma: 160,
  estrela: 64,
} as const satisfies Record<FreeKind, number>;

const ENTRANCE = {
  entrance: 'zoomin',
  duration: 700,
  delay: 0,
  easing: 'suave',
  loop: 'nenhuma',
} as const;

const HOVER_ENTRANCE = { ...ENTRANCE, hover: 'nenhum' } as const;

export const typedFree = (kind: FreeKind) =>
  freeForm(kind).some((field) => field.path.join('.') === 'text');

export const sameFree = (a: FreeRef | null, b: FreeRef | null) =>
  a?.sectionId === b?.sectionId && a?.id === b?.id;

export const freeCount = (site: Site) =>
  site.sections.reduce((total, section) => total + section.free.length, 0);

export function roomForFree(site: Site, sectionId: string): FreeRefusal | null {
  const section = site.sections.find((entry) => entry.id === sectionId);
  if (!section || section.free.length >= LIMITS.freePerSection) return 'section';
  return freeCount(site) >= LIMITS.freePerSite ? 'site' : null;
}

export function freeAt(site: Site, ref: FreeRef | null): Free | undefined {
  if (!ref) return undefined;
  const section = site.sections.find((entry) => entry.id === ref.sectionId);
  return section?.free.find((element) => element.id === ref.id);
}

export function freshFreeId(section: Section) {
  const taken = new Set(section.free.map((element) => element.id));
  let id = newSectionId();
  while (taken.has(id)) id = newSectionId();
  return id;
}

const topLayer = (section: Section) => Math.max(1, ...section.free.map((element) => element.z));

export function newFree(
  kind: FreeKind,
  section: Section,
  language: Locale,
  spot: FreeSpot = PLACE_SPOT,
): Free {
  const place = {
    id: freshFreeId(section),
    x: spot.x,
    y: spot.y,
    w: WIDTHS[kind],
    rot: kind === 'selo' ? -10 : 0,
    z: topLayer(section),
    opacity: 100,
  } as const;
  switch (kind) {
    case 'imagem':
      return { ...place, kind, corners: 'suave', frame: 'sombra', animation: HOVER_ENTRANCE };
    case 'texto':
      return {
        ...place,
        kind,
        text: say(language, 'freeText'),
        size: 'g',
        font: 'titulos',
        weight: 'forte',
        animation: ENTRANCE,
      };
    case 'botao':
      return {
        ...place,
        kind,
        text: say(language, 'freeButton'),
        size: 'm',
        animation: HOVER_ENTRANCE,
      };
    case 'selo':
      return { ...place, kind, text: say(language, 'freeBadge'), spin: false, animation: ENTRANCE };
    case 'forma':
      return { ...place, kind, shape: 'bolha', glow: false, animation: ENTRANCE };
    case 'estrela':
      return { ...place, kind, spin: false, animation: ENTRANCE };
  }
}

function editFree(
  site: Site,
  sectionId: string,
  update: (free: readonly Free[], section: Section) => readonly unknown[],
): Site {
  const next = editSection(site, sectionId, (section) => ({
    ...section,
    free: update(section.free, section),
  }));
  return next === site || siteSchema.safeParse(next).success ? next : site;
}

export const addFree = (site: Site, sectionId: string, element: Free) =>
  roomForFree(site, sectionId) ? site : editFree(site, sectionId, (free) => [...free, element]);

export function duplicateFree(site: Site, ref: FreeRef, id: string): Site {
  const source = freeAt(site, ref);
  if (!source || roomForFree(site, ref.sectionId)) return site;
  const copy = {
    ...source,
    id,
    x: Math.min(DUPLICATE_MAX_X, source.x + DUPLICATE_SHIFT.x),
    y: Math.min(LIMITS.freeY, source.y + DUPLICATE_SHIFT.y),
  };
  return editFree(site, ref.sectionId, (free) => [...free, copy]);
}

export const removeFree = (site: Site, ref: FreeRef) =>
  editFree(site, ref.sectionId, (free) => free.filter((element) => element.id !== ref.id));

function patched(element: Free, patch: Readonly<Record<string, unknown>>) {
  const next: Record<string, unknown> = { ...element, ...patch };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) Reflect.deleteProperty(next, key);
  }
  return next;
}

export const updateFree = (site: Site, ref: FreeRef, patch: Readonly<Record<string, unknown>>) =>
  editFree(site, ref.sectionId, (free) =>
    free.map((element) => (element.id === ref.id ? patched(element, patch) : element)),
  );
