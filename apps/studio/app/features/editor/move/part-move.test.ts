import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  clampOffset,
  dragOffset,
  isDrag,
  keyOffset,
  movablePart,
  moveRange,
  offsetOf,
  ORIGIN,
  sameOffset,
} from './part-move.ts';

const site = defaultSite('Loja', 'pt-BR');
const [hero, benefits] = site.sections;
const sectionOf = (index: number) => {
  const section = site.sections[index];
  if (!section) throw new Error('no section');
  return section;
};
const ref = (sectionId: string, hide: string | undefined, itemId?: string) => ({
  sectionId,
  field: 'title',
  hide,
  itemId,
});

const HOLDER = { left: 0, top: 0, right: 1200, bottom: 600 };
const PART = { left: 400, top: 100, right: 800, bottom: 180 };

describe('which parts move', () => {
  it('moves the hero eyebrow, title, text and buttons, and the heading of other sections', () => {
    const top = sectionOf(0);
    const list = sectionOf(1);
    expect(hero?.type).toBe('hero');
    expect(benefits?.type).toBe('benefits');
    for (const part of ['titulo', 'texto', 'selo', 'botoes']) {
      expect(movablePart(top, ref(top.id, part))).toBe(part);
    }
    expect(movablePart(list, ref(list.id, 'titulo'))).toBe('titulo');
    expect(movablePart(list, ref(list.id, 'texto'))).toBe('texto');
  });

  it('does not move items, the second button, parts without a key or parts of another type', () => {
    const top = sectionOf(0);
    const list = sectionOf(1);
    expect(movablePart(list, ref(list.id, 'itens'))).toBeUndefined();
    expect(movablePart(list, ref(list.id, 'titulo', 'item-1'))).toBeUndefined();
    expect(movablePart(top, ref(top.id, 'btn2'))).toBeUndefined();
    expect(movablePart(top, ref(top.id, undefined))).toBeUndefined();
    expect(movablePart(list, ref(list.id, 'selo'))).toBeUndefined();
  });

  it('reads a part that never moved as the origin', () => {
    expect(offsetOf(sectionOf(0), 'titulo')).toBe(ORIGIN);
  });
});

describe('keeping the part inside its section', () => {
  it('allows exactly the room between the part and the section edges', () => {
    expect(moveRange(ORIGIN, PART, HOLDER, 1, 1)).toEqual({
      min: { x: -400, y: -100 },
      max: { x: 400, y: 420 },
    });
  });

  it('measures in page pixels when the frame is zoomed and in desktop units when narrow', () => {
    const zoomed = { left: 200, top: 50, right: 400, bottom: 90 };
    const holder = { left: 0, top: 0, right: 600, bottom: 300 };
    expect(moveRange(ORIGIN, zoomed, holder, 0.5, 0.5)).toEqual({
      min: { x: -800, y: -100 },
      max: { x: 800, y: 420 },
    });
  });

  it('counts from where the part already is', () => {
    const start = { x: 100, y: -20 };
    expect(moveRange(start, PART, HOLDER, 1, 1)).toEqual({
      min: { x: -300, y: -120 },
      max: { x: 500, y: 400 },
    });
  });

  it('never leaves the stored range, even in a very large section', () => {
    const huge = { left: -9000, top: -9000, right: 9000, bottom: 9000 };
    expect(moveRange(ORIGIN, PART, huge, 1, 1)).toEqual({
      min: { x: -LIMITS.offset, y: -LIMITS.offset },
      max: { x: LIMITS.offset, y: LIMITS.offset },
    });
  });

  it('also keeps the part inside the sideways room shared by every page width', () => {
    expect(moveRange(ORIGIN, PART, HOLDER, 1, 1, { min: -60, max: 60 })).toEqual({
      min: { x: -60, y: -100 },
      max: { x: 60, y: 420 },
    });
    const beyond = moveRange({ x: 100, y: 0 }, PART, HOLDER, 1, 1, { min: -60, max: 60 });
    expect(beyond.min.x).toBe(-60);
    expect(beyond.max.x).toBe(100);
  });

  it('lets a part that is already outside move back without jumping', () => {
    const outside = { left: 1100, top: 100, right: 1400, bottom: 180 };
    const range = moveRange({ x: 300, y: 0 }, outside, HOLDER, 1, 1);
    expect(range.max.x).toBe(300);
    expect(range.min.x).toBe(-800);
  });

  it('clamps to the range and never stores negative zero', () => {
    const range = moveRange(ORIGIN, PART, HOLDER, 1, 1);
    expect(clampOffset({ x: 900, y: -900 }, range)).toEqual({ x: 400, y: -100 });
    expect(Object.is(clampOffset({ x: -0, y: 0 }, range).x, 0)).toBe(true);
  });
});

describe('dragging', () => {
  it('waits for more than 3 px before a press becomes a drag', () => {
    expect(isDrag(2, 1)).toBe(false);
    expect(isDrag(3, 1)).toBe(true);
  });

  it('snaps to a 4 px grid and to the original place within 10 px, like the mockup', () => {
    expect(dragOffset(ORIGIN, 9, -9, 1, 1)).toEqual({ x: 0, y: 0 });
    expect(dragOffset(ORIGIN, 13, 31, 1, 1)).toEqual({ x: 12, y: 32 });
    expect(dragOffset({ x: 40, y: 0 }, -2, 0, 1, 1)).toEqual({ x: 40, y: 0 });
  });

  it('turns screen pixels into stored units through the zoom and the narrow-page scale', () => {
    expect(dragOffset(ORIGIN, 20, 20, 0.5, 1)).toEqual({ x: 40, y: 40 });
    expect(dragOffset(ORIGIN, 13, 0, 1, 0.325)).toEqual({ x: 40, y: 0 });
  });
});

describe('keyboard steps', () => {
  it('moves 4 px with an arrow and 40 px with Shift', () => {
    expect(keyOffset(ORIGIN, 'ArrowRight', false)).toEqual({ x: 4, y: 0 });
    expect(keyOffset(ORIGIN, 'ArrowLeft', true)).toEqual({ x: -40, y: 0 });
    expect(keyOffset({ x: 4, y: 4 }, 'ArrowUp', false)).toEqual({ x: 4, y: 0 });
    expect(keyOffset(ORIGIN, 'ArrowDown', true)).toEqual({ x: 0, y: 40 });
  });

  it('ignores every other key', () => {
    expect(keyOffset(ORIGIN, 'Enter', false)).toBeUndefined();
    expect(keyOffset(ORIGIN, 'a', true)).toBeUndefined();
  });
});

describe('layers while moving', () => {
  const range = { min: { x: -100, y: -100 }, max: { x: 100, y: 100 } };
  const layered = { x: 4, y: 4, layer: 3 };

  it('keeps the layer through clamping, dragging and keyboard steps', () => {
    expect(clampOffset({ x: 500, y: 0, layer: -2 }, range)).toEqual({ x: 100, y: 0, layer: -2 });
    expect(dragOffset(layered, 8, 0, 1, 1).layer).toBe(3);
    expect(keyOffset(layered, 'ArrowRight', false)?.layer).toBe(3);
  });

  it('counts a different layer as a different place', () => {
    expect(sameOffset(layered, { ...layered })).toBe(true);
    expect(sameOffset(layered, { x: 4, y: 4 })).toBe(false);
    expect(sameOffset({ x: 4, y: 4, layer: 0 }, { x: 4, y: 4 })).toBe(true);
  });
});
