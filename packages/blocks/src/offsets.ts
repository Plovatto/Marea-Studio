import type { Offset } from '@marea/schema';
import type { Variables } from './theme.ts';

const OFFSET_WIDTH = 1200;
const MOVED = 'data-moved';
const LAYERED = 'data-layer';
const LAYER = '--mb-layer';
const X = '--mb-dx';
const Y = '--mb-dy';

const NARROWEST_PAGE = 320;
const NARROW_BELOW = 600;
const WIDE_PAD = 48;
const NARROW_PAD = 22;
const WIDTH_STEP = 8;

export const offsetScale = (width: number) => Math.min(1, width / OFFSET_WIDTH);

export interface Span {
  min: number;
  max: number;
}

function pageWidths() {
  const widths = [NARROW_BELOW - 1];
  for (let width = NARROWEST_PAGE; width < OFFSET_WIDTH; width += WIDTH_STEP) widths.push(width);
  return widths;
}

export function sideRoom(part: number, centered: boolean, edited: number): Span {
  let min = Number.NEGATIVE_INFINITY;
  let max = Number.POSITIVE_INFINITY;
  for (const width of pageWidths()) {
    const pad = width < NARROW_BELOW ? NARROW_PAD : WIDE_PAD;
    const scale = offsetScale(width);
    const widest = width - 2 * pad;
    const wide = width <= edited ? Math.min(part, widest) : widest;
    const before = centered ? (width - wide) / 2 : pad;
    const after = centered ? before : width - pad - wide;
    min = Math.max(min, Math.ceil(-before / scale));
    max = Math.min(max, Math.floor(after / scale));
  }
  return { min, max };
}

export const offsetAt = (offsets: Readonly<Record<string, Offset>>, key: string) =>
  Object.hasOwn(offsets, key) ? offsets[key] : undefined;

const layerOf = (offset: Offset) => offset.layer ?? 0;

const isMoved = (offset: Offset | undefined): offset is Offset =>
  offset !== undefined && (offset.x !== 0 || offset.y !== 0 || layerOf(offset) !== 0);

export function moved(offset: Offset | undefined) {
  if (!isMoved(offset)) return undefined;
  const style: Variables = { [X]: String(offset.x), [Y]: String(offset.y) };
  if (layerOf(offset) === 0) return { [MOVED]: '', style };
  return { [MOVED]: '', [LAYERED]: '', style: { ...style, [LAYER]: String(layerOf(offset)) } };
}

interface Paintable {
  setAttribute: HTMLElement['setAttribute'];
  removeAttribute: HTMLElement['removeAttribute'];
  style: Pick<CSSStyleDeclaration, 'setProperty' | 'removeProperty'>;
}

export function paintOffset(element: Paintable, offset: Offset) {
  element.removeAttribute(LAYERED);
  element.style.removeProperty(LAYER);
  if (!isMoved(offset)) {
    element.removeAttribute(MOVED);
    element.style.removeProperty(X);
    element.style.removeProperty(Y);
    return;
  }
  element.setAttribute(MOVED, '');
  element.style.setProperty(X, String(offset.x));
  element.style.setProperty(Y, String(offset.y));
  if (layerOf(offset) === 0) return;
  element.setAttribute(LAYERED, '');
  element.style.setProperty(LAYER, String(layerOf(offset)));
}
