import {
  jsonBytes,
  LIMITS,
  styleBytesTotal,
  type ElementStyle,
  type StyleFill,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  clearElementStyle,
  nextStyle,
  sameStyle,
  setElementStyle,
  type StyleUpdate,
} from './element-style.ts';
import { createEditorStore } from '../shared/index.ts';

const site = defaultSite('Loja', 'en');
const HERO = 'hero000001';
const CARDS = 'benefits01';

const section = (current: typeof site, id: string) => {
  const found = current.sections.find((entry) => entry.id === id);
  if (!found) throw new Error('section not found');
  return found;
};

const solid = (color: string): StyleFill => ({ type: 'solid', color });

const layer: StyleFill = {
  type: 'linear',
  angle: 90,
  stops: Array.from({ length: 6 }, (_entry, position) => ({
    color: 'rgba(255, 255, 255, 0.55)',
    position: position * 20,
  })),
};

const paint =
  (color: string): StyleUpdate =>
  (style) => ({ ...style, background: [solid(color)] });

const shadows = Array.from({ length: 4 }, () => ({
  x: 1,
  y: 1,
  blur: 1,
  spread: 1,
  color: 'rgba(255, 255, 255, 0.55)',
  inset: false,
}));
const wide: ElementStyle = {
  background: [layer, layer, layer],
  shadows,
  border: { width: 2, style: 'dashed', color: 'rgba(255, 255, 255, 0.55)' },
  glass: { blur: 10, saturation: 150, tint: '#FFFFFF', opacity: 40, highlight: false },
  radius: { topLeft: 12, topRight: 12, bottomRight: 12, bottomLeft: 12 },
  animation: { preset: 'gradient_shift', duration: 4000 },
};

describe('setElementStyle', () => {
  it('stores a normalized style on the section only', () => {
    const next = setElementStyle(site, HERO, 'section', paint('#ff0000'));

    expect(section(next, HERO).style).toEqual({ section: { background: [solid('#FF0000')] } });
    expect(section(next, CARDS)).toBe(section(site, CARDS));
  });

  it('refuses a value outside the range and keeps the same site', () => {
    const blur: StyleUpdate = (style) => ({
      ...style,
      shadows: [{ x: 0, y: 0, blur: 65, spread: 0, color: '#000000', inset: false }],
    });
    expect(setElementStyle(site, HERO, 'card', blur)).toBe(site);
  });

  it('refuses a value the schema rejects for that part', () => {
    const tilt: StyleUpdate = (style) => ({ ...style, filter: { blur: 4 } });
    const bad =
      (color: string): StyleUpdate =>
      (style) => ({ ...style, background: [solid(color)] });

    expect(setElementStyle(site, HERO, 'card', tilt)).toBe(site);
    expect(setElementStyle(site, HERO, 'card', bad('red'))).toBe(site);
    expect(setElementStyle(site, HERO, 'card', bad('url(x)'))).toBe(site);
  });

  it('refuses a combination that only fails across parts', () => {
    const faded = setElementStyle(site, HERO, 'section', (style) => ({ ...style, opacity: 50 }));
    const both = setElementStyle(faded, HERO, 'card', (style) => ({ ...style, opacity: 79 }));

    expect(section(faded, HERO).style?.section?.opacity).toBe(50);
    expect(both).toBe(faded);
  });

  it('refuses a second continuous animation in the same section', () => {
    const float: StyleUpdate = (style) => ({
      ...style,
      animation: { preset: 'float', duration: 4000 },
    });
    const first = setElementStyle(site, HERO, 'title', float);

    expect(section(first, HERO).style?.title?.animation?.preset).toBe('float');
    expect(setElementStyle(first, HERO, 'card', float)).toBe(first);
  });

  it('returns the same site when nothing changes', () => {
    const painted = setElementStyle(site, HERO, 'section', paint('#112233'));

    expect(setElementStyle(painted, HERO, 'section', paint('#112233'))).toBe(painted);
    expect(setElementStyle(painted, HERO, 'section', (style) => style)).toBe(painted);
    expect(setElementStyle(site, HERO, 'card', () => ({}))).toBe(site);
  });

  it('returns the same site for a section that does not exist', () => {
    expect(setElementStyle(site, 'missing', 'section', paint('#112233'))).toBe(site);
  });

  it('drops empty containers instead of storing them', () => {
    const empty: StyleUpdate = (style) => ({
      ...style,
      shadows: [],
      background: [],
      filter: {},
      radius: {},
      transform: {},
    });

    expect(setElementStyle(site, HERO, 'image', empty)).toBe(site);
    const filled = setElementStyle(site, HERO, 'image', (style) => ({
      ...style,
      filter: { blur: 3 },
      shadows: [],
    }));
    expect(section(filled, HERO).style).toEqual({ image: { filter: { blur: 3 } } });
  });

  it('clears one part and removes the style key with the last part', () => {
    const two = setElementStyle(
      setElementStyle(site, HERO, 'section', paint('#112233')),
      HERO,
      'card',
      paint('#445566'),
    );
    const one = clearElementStyle(two, HERO, 'card');
    const none = clearElementStyle(one, HERO, 'section');

    expect(Object.keys(section(one, HERO).style ?? {})).toEqual(['section']);
    expect('style' in section(none, HERO)).toBe(false);
    expect(clearElementStyle(none, HERO, 'section')).toBe(none);
  });

  it('stores colors in the canonical form and refuses an impossible one', () => {
    const twoStops =
      (first: string, second: string): StyleUpdate =>
      (style) => ({
        ...style,
        background: [
          {
            type: 'linear',
            angle: 90,
            stops: [
              { color: first, position: 0 },
              { color: second, position: 100 },
            ],
          },
        ],
      });
    const stored = setElementStyle(site, HERO, 'section', twoStops('rgba(255,0,0,.5)', '#00ff00'));

    expect(section(stored, HERO).style?.section?.background).toEqual([
      {
        type: 'linear',
        angle: 90,
        stops: [
          { color: 'rgba(255, 0, 0, 0.5)', position: 0 },
          { color: '#00FF00', position: 100 },
        ],
      },
    ]);
    expect(setElementStyle(site, HERO, 'section', twoStops('rgba(300,0,0,1)', '#00ff00'))).toBe(
      site,
    );
    expect(setElementStyle(site, HERO, 'section', twoStops('rgba(1,1,1,1.5)', '#00ff00'))).toBe(
      site,
    );
  });

  it('refuses a style that would pass the size of one element', () => {
    expect(jsonBytes(wide)).toBeGreaterThan(LIMITS.styleElementBytes);
    expect(setElementStyle(site, HERO, 'section', () => wide)).toBe(site);
    expect(
      setElementStyle(site, HERO, 'section', () => ({ ...wide, shadows: [], border: undefined })),
    ).not.toBe(site);
  });

  it('stops growing when the style of the whole site is full', () => {
    const heavy: StyleUpdate = (style) => ({ ...style, background: [layer, layer, layer] });
    const targets = ['section', 'background', 'card', 'button', 'title', 'image'] as const;
    let current = site;
    let refused = false;

    for (const entry of site.sections) {
      for (const target of targets) {
        const next = setElementStyle(current, entry.id, target, heavy);
        refused = refused || next === current;
        current = next;
      }
    }

    expect(refused).toBe(true);
    expect(styleBytesTotal(current.sections)).toBeLessThanOrEqual(LIMITS.styleBytes);
    expect(styleBytesTotal(current.sections)).toBeGreaterThan(LIMITS.styleBytes - 4000);
  });
});

describe('nextStyle', () => {
  it('reports a refusal instead of throwing', () => {
    const update: StyleUpdate = (style) => ({ ...style, opacity: 1 });
    expect(nextStyle(section(site, HERO), 'card', update)).toEqual({ ok: false, reason: 'cross' });
  });

  it('tells a part that is too large from a combination that does not fit', () => {
    const faded = setElementStyle(site, HERO, 'section', (style) => ({ ...style, opacity: 50 }));
    const crossing = nextStyle(section(faded, HERO), 'card', (style) => ({
      ...style,
      opacity: 79,
    }));

    expect(nextStyle(section(site, HERO), 'section', () => wide)).toEqual({
      ok: false,
      reason: 'part',
    });
    expect(crossing).toEqual({ ok: false, reason: 'cross' });
  });

  it('compares styles by content', () => {
    const style: ElementStyle = { opacity: 90 };
    expect(sameStyle({ card: style }, { card: { ...style } })).toBe(true);
    expect(sameStyle({ card: style }, undefined)).toBe(false);
    expect(sameStyle(undefined, undefined)).toBe(true);
  });
});

describe('history of a style edit', () => {
  const slide =
    (value: number): StyleUpdate =>
    (style) => ({ ...style, opacity: value });

  it('joins a whole drag in one undo step and redoes it', () => {
    const store = createEditorStore(site);
    const { change, endEdit } = store.getState();
    const key = 'style.card.opacity';

    for (const value of [95, 90, 85]) {
      change((current) => setElementStyle(current, HERO, 'card', slide(value)), key);
    }
    endEdit();
    store.temporal.getState().undo();
    expect(store.getState().site).toBe(site);

    store.temporal.getState().redo();
    expect(section(store.getState().site, HERO).style?.card?.opacity).toBe(85);
  });

  it('makes two gestures two steps', () => {
    const store = createEditorStore(site);
    const { change, endEdit } = store.getState();

    change((current) => setElementStyle(current, HERO, 'card', slide(90)), 'style.card.opacity');
    endEdit();
    change((current) => setElementStyle(current, HERO, 'card', slide(70)), 'style.card.opacity');
    endEdit();
    store.temporal.getState().undo();

    expect(section(store.getState().site, HERO).style?.card?.opacity).toBe(90);
  });

  it('never lets a refused change into the draft or the history', () => {
    const store = createEditorStore(site);
    const refused = store
      .getState()
      .change((current) => setElementStyle(current, HERO, 'card', slide(1)));

    expect(refused).toBe(false);
    expect(store.getState().site).toBe(site);
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });
});
