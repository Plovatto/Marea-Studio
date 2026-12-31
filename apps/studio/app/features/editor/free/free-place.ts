import { createTranslator, studio, type Locale } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import type { Free, FreeRef, FreeSpot } from './free-ops.ts';
import { clamp } from '../move/index.ts';
import { stillRect } from '../move/index.ts';

const t = createTranslator(studio);

export const FREE_SELECTOR = '[data-free-id]';

export interface FreeBounds {
  left: number;
  top: number;
  width: number;
  height: number;
  layerWidth: number;
  layerHeight: number;
  safe: number;
}

export interface FreeFrame extends FreeBounds {
  element: HTMLElement;
  slot: HTMLElement;
  zoom: number;
  painted: { x: string; y: string; w: string };
}

const withoutText = (key: string, value: unknown) => (key === 'text' ? undefined : value);

export const freeLayout = (element: Free | undefined) => JSON.stringify(element, withoutText);

export const freeSelector = (ref: FreeRef) =>
  `section[id="${ref.sectionId}"] [data-free-id="${ref.id}"]`;

export function readFree(element: Element): FreeRef | undefined {
  const box = element.closest<HTMLElement>(FREE_SELECTOR);
  const sectionId = box?.closest('section.mb-section')?.id;
  const id = box?.dataset.freeId;
  return sectionId && id ? { sectionId, id } : undefined;
}

export function measureFree(host: HTMLElement, ref: FreeRef, width: number): FreeFrame | null {
  const element = host.querySelector<HTMLElement>(freeSelector(ref));
  const layer = element?.closest<HTMLElement>('.mb-free-layer');
  const slot = element?.parentElement;
  if (!element || !layer || !slot) return null;
  const zoom = host.getBoundingClientRect().width / width || 1;
  const outer = layer.getBoundingClientRect();
  const rect = stillRect(element);
  return {
    element,
    slot,
    zoom,
    left: (rect.left - outer.left) / zoom,
    top: (rect.top - outer.top) / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
    layerWidth: outer.width / zoom,
    layerHeight: outer.height / zoom,
    safe: Math.max(0, (slot.getBoundingClientRect().top - outer.top) / zoom),
    painted: {
      x: slot.style.getPropertyValue('--mb-free-x'),
      y: slot.style.getPropertyValue('--mb-free-y'),
      w: slot.style.getPropertyValue('--mb-free-w'),
    },
  };
}

export const lowestTop = (bounds: FreeBounds) =>
  Math.min(
    LIMITS.freeY,
    Math.max(0, Math.floor(bounds.layerHeight - 2 * bounds.safe - bounds.height)),
  );

export function spotAt(bounds: FreeBounds, left: number, top: number): FreeSpot {
  const { safe, layerWidth } = bounds;
  const edge = Math.max(safe, layerWidth - safe - bounds.width);
  const x = layerWidth > 0 ? (clamp(left, safe, edge) / layerWidth) * LIMITS.freeX : 0;
  return {
    x: clamp(Math.round(x), 0, LIMITS.freeX),
    y: Math.round(clamp(top - safe, 0, lowestTop(bounds))),
  };
}

export function stepSpot(bounds: FreeBounds, step: FreeSpot): Partial<FreeSpot> {
  const spot = spotAt(bounds, bounds.left + step.x, bounds.top + step.y);
  if (step.x === 0) return spot.y === Math.round(bounds.top - bounds.safe) ? {} : { y: spot.y };
  const left = renderedLeft(spot.x, bounds.width, bounds.layerWidth, bounds.safe);
  return left === Math.round(bounds.left) ? {} : { x: spot.x };
}

export const widthAt = (bounds: FreeBounds, width: number) =>
  clamp(
    Math.round(width),
    LIMITS.freeWidthMin,
    Math.max(
      LIMITS.freeWidthMin,
      Math.min(LIMITS.freeWidth, Math.floor(bounds.layerWidth - 2 * bounds.safe)),
    ),
  );

export function renderedLeft(x: number, w: number, layerWidth: number, safe = 0) {
  const span = Math.min(w, layerWidth - 2 * safe);
  return Math.round(
    Math.max(safe, Math.min((x / LIMITS.freeX) * layerWidth, layerWidth - safe - span)),
  );
}

export function paintFree(frame: FreeFrame, spot: FreeSpot | null, width: number | null) {
  const { style } = frame.slot;
  if (spot) {
    style.setProperty('--mb-free-x', `${String(spot.x / 10)}%`);
    style.setProperty('--mb-free-y', `${String(spot.y)}px`);
  }
  if (width !== null) style.setProperty('--mb-free-w', `${String(width)}px`);
}

export function unpaintFree(frame: FreeFrame) {
  const { style } = frame.slot;
  style.setProperty('--mb-free-x', frame.painted.x);
  style.setProperty('--mb-free-y', frame.painted.y);
  style.setProperty('--mb-free-w', frame.painted.w);
}

export function freePositionText(locale: Locale, spot: FreeSpot) {
  const count = new Intl.NumberFormat(locale);
  return t(locale, 'freePosition', { x: count.format(spot.x), y: count.format(spot.y) });
}

export const freeWidthText = (locale: Locale, width: number) =>
  t(locale, 'freeWidthDone', { w: new Intl.NumberFormat(locale).format(width) });
