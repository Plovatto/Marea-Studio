import { createTranslator, templates, type Locale } from '@marea/i18n';
import {
  FREE_HOVERS,
  freeForm,
  LIMITS,
  siteSchema,
  STILL_ANIMATION,
  type Animation,
  type FreeKind,
  type Hover,
  type Site,
} from '@marea/schema';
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

function unusedId(taken: Set<string>) {
  let id = newSectionId();
  while (taken.has(id)) id = newSectionId();
  taken.add(id);
  return id;
}

export function freeIdMaker(section: Section) {
  const taken = new Set(section.free.map((element) => element.id));
  return () => unusedId(taken);
}

export const freshFreeId = (section: Section) => freeIdMaker(section)();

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

export type LayerMove = 'front' | 'back';

const paintOrder = (free: readonly Free[]) =>
  free
    .map((element, index) => ({ element, index }))
    .toSorted((first, second) => first.element.z - second.element.z || first.index - second.index)
    .map(({ element }) => element);

export function freeAtEdge(site: Site, ref: FreeRef, move: LayerMove) {
  const section = site.sections.find((entry) => entry.id === ref.sectionId);
  const order = paintOrder(section?.free ?? []);
  const edge = move === 'front' ? order.at(-1) : order[0];
  return edge?.id === ref.id;
}

function relayered(free: readonly Free[], id: string, move: LayerMove) {
  const others = paintOrder(free).filter((element) => element.id !== id);
  const layers = others.map((element) => element.z);
  const wanted = move === 'front' ? Math.max(...layers) + 1 : Math.min(...layers) - 1;
  if (wanted >= 0 && wanted <= LIMITS.freeLayer) {
    return free.map((element) => (element.id === id ? { ...element, z: wanted } : element));
  }
  const shift = move === 'front' ? 0 : 1;
  const layerOf = new Map(others.map((element, index) => [element.id, index + shift]));
  layerOf.set(id, move === 'front' ? others.length : 0);
  return free.map((element) => ({ ...element, z: layerOf.get(element.id) ?? element.z }));
}

export const layerFree = (site: Site, ref: FreeRef, move: LayerMove) =>
  !freeAt(site, ref) || freeAtEdge(site, ref, move)
    ? site
    : editFree(site, ref.sectionId, (free) => relayered(free, ref.id, move));

interface DroppedImage {
  id: string;
  key: string;
}

export function addImages(
  site: Site,
  sectionId: string,
  images: readonly DroppedImage[],
  spot: FreeSpot,
  language: Locale,
): Site {
  return images.reduce((current, { id, key }, index) => {
    const section = current.sections.find((entry) => entry.id === sectionId);
    if (!section) return current;
    const base = newFree('imagem', section, language, {
      x: Math.min(DUPLICATE_MAX_X, spot.x + index * DUPLICATE_SHIFT.x),
      y: Math.min(LIMITS.freeY, spot.y + index * DUPLICATE_SHIFT.y),
    });
    if (base.kind !== 'imagem') return current;
    return addFree(current, sectionId, { ...base, id, image: { key, alt: '' } });
  }, site);
}

const HOVERING = new Set<FreeKind>(['imagem', 'botao']);

export const freeHovers = (kind: FreeKind): readonly Hover[] =>
  HOVERING.has(kind) ? FREE_HOVERS : [];

function fitFreeMotion(kind: FreeKind, value: Animation): Animation {
  const { entrance, duration, delay, easing, loop, hover } = value;
  const timing = { entrance, duration, delay, easing, loop };
  if (!HOVERING.has(kind)) return timing;
  return { ...timing, hover: hover && freeHovers(kind).includes(hover) ? hover : 'nenhum' };
}

export const freeMotionOf = (element: Free): Animation =>
  element.animation ?? fitFreeMotion(element.kind, STILL_ANIMATION);

export function setFreeMotion(site: Site, ref: FreeRef, value: Animation): Site {
  const element = freeAt(site, ref);
  return element ? updateFree(site, ref, { animation: fitFreeMotion(element.kind, value) }) : site;
}
