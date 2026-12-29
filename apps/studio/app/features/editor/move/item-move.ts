import { LIMITS, MOVABLE_ITEM_TYPES, type Offset, type Site } from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import { ORIGIN, type Steps } from './part-move.ts';

export interface ItemRef {
  sectionId: string;
  itemId: string;
}

export interface ActiveItem extends ItemRef {
  section: Section;
  index: number;
}

export type LayerStep = 'forward' | 'backward' | 'front' | 'back';

export interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Alignment {
  x: number[];
  y: number[];
}

const GRID_ITEM = '.mb-grid > li';
const SNAP_PIXELS = 6;
const FLUSH_PIXELS = 1;

export const ITEM_STEPS: Steps = { near: 1, far: 10 };

export const BURST_MS = 700;

export const sectionOf = (ref: ItemRef | null) => ref?.sectionId ?? null;

export const sameItem = (a: ItemRef | null, b: ItemRef | null) =>
  a !== null && b !== null && a.sectionId === b.sectionId && a.itemId === b.itemId;

const hides = (section: Section, part: string) =>
  (section.hide as Partial<Record<string, boolean>>)[part] === true;

export function findItem(site: Site, ref: ItemRef | null): ActiveItem | undefined {
  const section = site.sections.find((entry) => entry.id === ref?.sectionId);
  if (!ref || !section || section.hidden || hides(section, 'itens')) return undefined;
  if (!(MOVABLE_ITEM_TYPES as readonly string[]).includes(section.type)) return undefined;
  const index = section.items.findIndex((entry) => entry.id === ref.itemId);
  return index === -1 ? undefined : { ...ref, section, index };
}

export function itemUnder(site: Site, target: Element): ItemRef | undefined {
  const holder = target.closest(GRID_ITEM);
  const list = holder?.parentElement;
  const sectionId = holder?.closest('section.mb-section')?.id;
  const section = site.sections.find((entry) => entry.id === sectionId);
  const index = holder && list ? Array.prototype.indexOf.call(list.children, holder) : -1;
  const itemId =
    list?.children.length === section?.items.length ? section?.items[index]?.id : undefined;
  if (!section || itemId === undefined) return undefined;
  const found = findItem(site, { sectionId: section.id, itemId });
  return found && { sectionId: found.sectionId, itemId: found.itemId };
}

export const itemSelector = ({ sectionId, index }: Pick<ActiveItem, 'sectionId' | 'index'>) =>
  `section[id="${sectionId}"] ${GRID_ITEM}:nth-child(${String(index + 1)})`;

export const storedOffset = (section: Section, itemId: string): Offset =>
  (section.offsets as Partial<Record<string, Offset>>)[itemId] ?? ORIGIN;

export const atLimit = (section: Section, itemId: string) =>
  !Object.hasOwn(section.offsets, itemId) &&
  Object.keys(section.offsets).length >= LIMITS.positioned;

export function stepLayer(layer: number, step: LayerStep) {
  const next = {
    forward: layer + 1,
    backward: layer - 1,
    front: LIMITS.layer,
    back: -LIMITS.layer,
  }[step];
  return Math.min(LIMITS.layer, Math.max(-LIMITS.layer, next));
}

export const withLayer = (offset: Offset, layer: number): Offset => ({ ...offset, layer });

const spots = (first: number, last: number) => [first, (first + last) / 2, last];

function pull(edges: readonly number[], lines: readonly number[]) {
  const gaps = edges
    .flatMap((edge) => lines.map((line) => line - edge))
    .filter((gap) => Math.abs(gap) <= SNAP_PIXELS);
  return gaps.reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best), gaps[0] ?? 0);
}

function shifted(rect: Edges, dx: number, dy: number): Edges {
  return {
    left: rect.left + dx,
    right: rect.right + dx,
    top: rect.top + dy,
    bottom: rect.bottom + dy,
  };
}

export function snapOffset(
  start: Offset,
  next: Offset,
  rect: Edges,
  holder: Edges,
  zoom: number,
  scale: number,
): Offset {
  const moved = shifted(rect, (next.x - start.x) * scale * zoom, (next.y - start.y) * zoom);
  const pullX = pull(spots(moved.left, moved.right), spots(holder.left, holder.right));
  const pullY = pull(spots(moved.top, moved.bottom), spots(holder.top, holder.bottom));
  return {
    ...next,
    x: next.x + Math.round(pullX / (scale * zoom)),
    y: next.y + Math.round(pullY / zoom),
  };
}

const flush = (edges: readonly number[], lines: readonly number[]) =>
  lines.filter((line) => edges.some((edge) => Math.abs(edge - line) <= FLUSH_PIXELS));

export function alignment(
  start: Offset,
  placed: Offset,
  rect: Edges,
  holder: Edges,
  zoom: number,
  scale: number,
): Alignment {
  const moved = shifted(rect, (placed.x - start.x) * scale * zoom, (placed.y - start.y) * zoom);
  return {
    x: flush(spots(moved.left, moved.right), spots(holder.left, holder.right)),
    y: flush(spots(moved.top, moved.bottom), spots(holder.top, holder.bottom)),
  };
}

export const both =
  <E>(first: (event: E) => void, second: (event: E) => void) =>
  (event: E) => {
    first(event);
    second(event);
  };
