import { offsetScale, sideRoom } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset, Site } from '@marea/schema';
import { flushSync } from 'react-dom';
import type { Section } from '../../../lib/sections.ts';
import { setOffset } from '../shared/index.ts';
import { partSelector, type PartRef } from './part-edit.ts';
import {
  clampOffset,
  movablePart,
  moveRange,
  offsetOf,
  ORIGIN,
  sameOffset,
  type MoveRange,
} from './part-move.ts';

const t = createTranslator(studio);

export interface MoveTarget {
  ref: PartRef;
  part: string;
  start: Offset;
}

export type Change = (operation: (site: Site) => Site, editing?: string) => boolean;

export interface Measured {
  element: HTMLElement;
  range: MoveRange;
  zoom: number;
  scale: number;
  rect: DOMRect;
  holder: DOMRect;
}

interface Placer {
  host: HTMLElement | null;
  width: number;
  change: Change;
}

interface Resetter {
  change: Change;
  announce: (message: string) => void;
  locale: Locale;
}

export function targetOf(section: Section | undefined, ref: PartRef | null): MoveTarget | null {
  const part = section && ref ? movablePart(section, ref) : undefined;
  return section && ref && part ? { ref, part, start: offsetOf(section, part) } : null;
}

export function stillRect(element: HTMLElement) {
  if (typeof element.getAnimations !== 'function') return element.getBoundingClientRect();
  const animations = element.getAnimations();
  const effects = animations.map((animation) => animation.effect);
  for (const animation of animations) animation.effect = null;
  const rect = element.getBoundingClientRect();
  animations.forEach((animation, index) => {
    animation.effect = effects[index] ?? null;
  });
  return rect;
}

export function measureElement(
  host: HTMLElement,
  width: number,
  element: HTMLElement,
  start: Offset,
): Measured | null {
  const holder = element.closest('section.mb-section');
  if (!holder) return null;
  const zoom = host.getBoundingClientRect().width / width || 1;
  const scale = offsetScale(width);
  const rect = stillRect(element);
  const holderRect = holder.getBoundingClientRect();
  const centered = holder.getAttribute('data-align') !== 'left';
  const range = moveRange(
    start,
    rect,
    holderRect,
    zoom,
    scale,
    sideRoom(rect.width / zoom, centered, width),
  );
  return { element, range, zoom, scale, rect, holder: holderRect };
}

export function measureMove(host: HTMLElement, width: number, target: MoveTarget): Measured | null {
  const element = host.querySelector<HTMLElement>(partSelector(target.ref));
  return element ? measureElement(host, width, element, target.start) : null;
}

export const placeKey = (target: MoveTarget) => `${target.ref.sectionId}.offsets.${target.part}`;

export function placePart(
  { host, width, change }: Placer,
  target: MoveTarget,
  offset: Offset,
  editing?: string,
): Offset | undefined {
  const measured = host ? measureMove(host, width, target) : null;
  if (!measured) return undefined;
  const next = clampOffset(offset, measured.range);
  if (!sameOffset(next, target.start)) {
    change((site) => setOffset(site, target.ref.sectionId, target.part, next), editing);
  }
  return next;
}

export function positionText(locale: Locale, offset: Offset) {
  const count = new Intl.NumberFormat(locale);
  return t(locale, 'partMovePosition', { x: count.format(offset.x), y: count.format(offset.y) });
}

export function resetPart(
  { change, announce, locale }: Resetter,
  target: MoveTarget,
  name: string,
) {
  const done = flushSync(() =>
    change((site) => setOffset(site, target.ref.sectionId, target.part, ORIGIN)),
  );
  if (done) announce(t(locale, 'partResetDone', { part: name }));
  return done;
}
