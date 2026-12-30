import type { Span } from '@marea/blocks';
import { LIMITS, MOVABLE_PARTS, type Offset } from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import type { PartRef } from './part-edit.ts';

export const ORIGIN: Offset = { x: 0, y: 0 };

const GRID = 4;
const SNAP = 10;
export const STEP = 4;
const BIG_STEP = 40;
const DRAG_START = 3;

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MoveRange {
  min: Offset;
  max: Offset;
}

export function movablePart(section: Section, ref: PartRef): string | undefined {
  const { hide } = ref;
  if (ref.itemId !== undefined || !hide) return undefined;
  return (MOVABLE_PARTS[section.type] as readonly string[]).includes(hide) ? hide : undefined;
}

export const offsetOf = (section: Section, part: string): Offset =>
  (section.offsets as Partial<Record<string, Offset>>)[part] ?? ORIGIN;

export const sameOffset = (a: Offset, b: Offset) =>
  a.x === b.x && a.y === b.y && (a.layer ?? 0) === (b.layer ?? 0);

const STORED: Span = { min: -LIMITS.offset, max: LIMITS.offset };

function axis(
  at: number,
  before: number,
  after: number,
  scale: number,
  limit: Span,
): [number, number] {
  const low = Math.max(at + Math.ceil(before / scale), limit.min, STORED.min);
  const high = Math.min(at + Math.floor(after / scale), limit.max, STORED.max);
  return [Math.min(at, low), Math.max(at, high)];
}

export function moveRange(
  start: Offset,
  part: Rect,
  holder: Rect,
  zoom: number,
  scale: number,
  across: Span = STORED,
): MoveRange {
  const [minX, maxX] = axis(
    start.x,
    (holder.left - part.left) / zoom,
    (holder.right - part.right) / zoom,
    scale,
    across,
  );
  const [minY, maxY] = axis(
    start.y,
    (holder.top - part.top) / zoom,
    (holder.bottom - part.bottom) / zoom,
    1,
    STORED,
  );
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value)) || 0;

export const clampOffset = (offset: Offset, range: MoveRange): Offset => ({
  ...offset,
  x: clamp(offset.x, range.min.x, range.max.x),
  y: clamp(offset.y, range.min.y, range.max.y),
});

function snap(value: number) {
  const grid = Math.round(value / GRID) * GRID;
  return Math.abs(grid) < SNAP ? 0 : grid;
}

export const isDrag = (dx: number, dy: number) => Math.abs(dx) + Math.abs(dy) > DRAG_START;

export function dragOffset(
  start: Offset,
  dx: number,
  dy: number,
  zoom: number,
  scale: number,
): Offset {
  return { ...start, x: snap(start.x + dx / zoom / scale), y: snap(start.y + dy / zoom) };
}

export const shiftOffset = (offset: Offset, dx: number, dy: number): Offset => ({
  ...offset,
  x: offset.x + dx,
  y: offset.y + dy,
});

const DIRECTIONS: Partial<Record<string, Offset>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

export interface Steps {
  near: number;
  far: number;
}

const PART_STEPS: Steps = { near: STEP, far: BIG_STEP };

export function keyOffset(
  current: Offset,
  key: string,
  far: boolean,
  steps: Steps = PART_STEPS,
): Offset | undefined {
  const direction = DIRECTIONS[key];
  if (!direction) return undefined;
  const step = far ? steps.far : steps.near;
  return shiftOffset(current, direction.x * step, direction.y * step);
}
