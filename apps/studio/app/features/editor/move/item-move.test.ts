import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import { setItemOffset } from '../shared/index.ts';
import {
  alignment,
  atLimit,
  findItem,
  ITEM_STEPS,
  itemSelector,
  sameItem,
  snapOffset,
  stepLayer,
  storedOffset,
  withLayer,
  type Edges,
} from './item-move.ts';
import { keyOffset, ORIGIN } from './part-move.ts';

const site = defaultSite('Loja', 'pt-BR');
const [benefits] = site.sections.filter((entry) => entry.type === 'benefits');
const [hero] = site.sections.filter((entry) => entry.type === 'hero');
if (!benefits || !hero) throw new Error('the starter site lacks a section');
const first = benefits.items[0]?.id ?? '';
const benefitsOf = (value: Site) =>
  value.sections.find((entry) => entry.id === benefits.id) ?? benefits;

const HOLDER: Edges = { left: 0, top: 0, right: 1200, bottom: 600 };
const CARD: Edges = { left: 400, top: 100, right: 800, bottom: 300 };

describe('layer steps', () => {
  it.each([
    ['forward', 0, 1],
    ['forward', 9, 10],
    ['forward', 10, 10],
    ['forward', -10, -9],
    ['backward', 0, -1],
    ['backward', -9, -10],
    ['backward', -10, -10],
    ['backward', 10, 9],
    ['front', -4, 10],
    ['front', 10, 10],
    ['back', 6, -10],
    ['back', -10, -10],
  ] as const)('%s from %i gives %i', (step, from, to) => {
    expect(stepLayer(from, step)).toBe(to);
  });

  it('never leaves the stored range', () => {
    for (let layer = -LIMITS.layer; layer <= LIMITS.layer; layer += 1) {
      for (const step of ['forward', 'backward', 'front', 'back'] as const) {
        const next = stepLayer(layer, step);
        expect(Number.isInteger(next)).toBe(true);
        expect(Math.abs(next)).toBeLessThanOrEqual(LIMITS.layer);
      }
    }
  });

  it('keeps the position when the layer changes', () => {
    expect(withLayer({ x: 3, y: -2 }, 5)).toEqual({ x: 3, y: -2, layer: 5 });
    expect(withLayer({ x: 3, y: -2, layer: 1 }, 0)).toEqual({ x: 3, y: -2, layer: 0 });
  });
});

describe('keyboard steps for items', () => {
  it('moves 1 pixel, or 10 with Shift, in each direction', () => {
    expect(keyOffset(ORIGIN, 'ArrowRight', false, ITEM_STEPS)).toEqual({ x: 1, y: 0 });
    expect(keyOffset(ORIGIN, 'ArrowLeft', true, ITEM_STEPS)).toEqual({ x: -10, y: 0 });
    expect(keyOffset({ x: 5, y: 5 }, 'ArrowUp', false, ITEM_STEPS)).toEqual({ x: 5, y: 4 });
    expect(keyOffset({ x: 5, y: 5 }, 'ArrowDown', true, ITEM_STEPS)).toEqual({ x: 5, y: 15 });
  });

  it('keeps the layer and ignores other keys', () => {
    expect(keyOffset({ x: 0, y: 0, layer: 3 }, 'ArrowRight', false, ITEM_STEPS)?.layer).toBe(3);
    expect(keyOffset(ORIGIN, 'Enter', false, ITEM_STEPS)).toBeUndefined();
  });
});

describe('snapping to the section edges and centre', () => {
  it('pulls the centre of the card to the centre of the section within 6 pixels', () => {
    const next = { x: 5, y: 0 };
    expect(snapOffset(ORIGIN, next, CARD, HOLDER, 1, 1).x).toBe(0);
    expect(snapOffset(ORIGIN, { x: -6, y: 0 }, CARD, HOLDER, 1, 1).x).toBe(0);
  });

  it('prefers the exact match to a nearby one', () => {
    const near: Edges = { left: 395, top: 0, right: 805, bottom: 600 };
    expect(snapOffset(ORIGIN, ORIGIN, CARD, near, 1, 1).x).toBe(0);
  });

  it('leaves the card alone beyond 6 pixels', () => {
    expect(snapOffset(ORIGIN, { x: 7, y: 0 }, CARD, HOLDER, 1, 1).x).toBe(7);
  });

  it('pulls the top and the bottom of the card to the top and the bottom of the section', () => {
    expect(snapOffset(ORIGIN, { x: 20, y: -96 }, CARD, HOLDER, 1, 1).y).toBe(-100);
    expect(snapOffset(ORIGIN, { x: 20, y: 296 }, CARD, HOLDER, 1, 1).y).toBe(300);
    expect(snapOffset(ORIGIN, { x: 20, y: 17 }, CARD, HOLDER, 1, 1).y).toBe(17);
  });

  it('works in design pixels when the frame is zoomed and the page is narrow', () => {
    const half = snapOffset(ORIGIN, { x: 8, y: 0 }, CARD, HOLDER, 0.5, 0.5);
    expect(half.x).toBe(0);
    expect(snapOffset(ORIGIN, { x: 30, y: 0 }, CARD, HOLDER, 0.5, 0.5).x).toBe(30);
  });

  it('keeps the layer and never produces a fraction', () => {
    const next = snapOffset(
      { x: 0, y: 0, layer: 4 },
      { x: 3, y: 1, layer: 4 },
      CARD,
      HOLDER,
      0.7,
      0.4,
    );
    expect(next.layer).toBe(4);
    expect(Number.isInteger(next.x)).toBe(true);
    expect(Number.isInteger(next.y)).toBe(true);
  });

  it('draws a guide only where the card is flush with the section', () => {
    expect(alignment(ORIGIN, ORIGIN, CARD, HOLDER, 1, 1)).toEqual({ x: [600], y: [300] });
    expect(alignment(ORIGIN, { x: 0, y: -100 }, CARD, HOLDER, 1, 1)).toEqual({ x: [600], y: [0] });
    expect(alignment(ORIGIN, { x: 30, y: 17 }, CARD, HOLDER, 1, 1)).toEqual({ x: [], y: [] });
  });
});

describe('finding an item of the page', () => {
  const ref = { sectionId: benefits.id, itemId: first };

  it('finds the position of a card and its selector', () => {
    const active = findItem(site, ref);
    expect(active?.index).toBe(0);
    expect(itemSelector(active ?? { sectionId: '', index: 0 })).toBe(
      `section[id="${benefits.id}"] .mb-grid > li:nth-child(1)`,
    );
  });

  it('ignores unknown ids, other types, hidden sections and hidden item lists', () => {
    expect(findItem(site, null)).toBeUndefined();
    expect(findItem(site, { ...ref, itemId: 'nope' })).toBeUndefined();
    expect(findItem(site, { ...ref, sectionId: 'nope' })).toBeUndefined();
    expect(findItem(site, { sectionId: hero.id, itemId: first })).toBeUndefined();
    const changed = (change: object) =>
      siteSchema.parse({
        ...site,
        sections: site.sections.map((entry) =>
          entry.id === benefits.id ? { ...entry, ...change } : entry,
        ),
      });
    expect(findItem(changed({ hidden: true }), ref)).toBeUndefined();
    expect(findItem(changed({ hide: { itens: true } }), ref)).toBeUndefined();
  });

  it('compares two references by section and item', () => {
    expect(sameItem(ref, { ...ref })).toBe(true);
    expect(sameItem(ref, { ...ref, itemId: 'other' })).toBe(false);
    expect(sameItem(ref, null)).toBe(false);
    expect(sameItem(null, null)).toBe(false);
  });
});

describe('what is stored for an item', () => {
  it('reads the stored position or the origin', () => {
    expect(storedOffset(benefits, first)).toEqual(ORIGIN);
    const placed = setItemOffset(site, benefits.id, first, { x: 7, y: 8, layer: 2 });
    expect(storedOffset(benefitsOf(placed), first)).toEqual({ x: 7, y: 8, layer: 2 });
  });

  it('is at the limit only for a new thing once the section holds 60', () => {
    const full = {
      ...benefits,
      offsets: Object.fromEntries(
        Array.from({ length: LIMITS.positioned }, (_, index) => [`k${String(index)}`, ORIGIN]),
      ),
    };
    expect(atLimit(full, 'k3')).toBe(false);
    expect(atLimit(full, first)).toBe(true);
    expect(atLimit(benefits, first)).toBe(false);
  });
});
