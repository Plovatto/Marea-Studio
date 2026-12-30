import { describe, expect, it, vi } from 'vitest';
import { IDLE_EDGE_SCROLL, type EdgeScroll } from './edge-scroll.ts';
import {
  beginGesture,
  driveGesture,
  gestureDelta,
  ownsPointer,
  pointOf,
  pulled,
} from './move-engine.ts';

const down = { pointerId: 7, clientX: 100, clientY: 200 };

describe('move engine gestures', () => {
  it('starts at the pointer position, not dragged, with its own last point', () => {
    const gesture = beginGesture(down);
    expect(gesture).toEqual({
      pointer: 7,
      x: 100,
      y: 200,
      last: { x: 100, y: 200 },
      dragged: false,
    });
    expect(pointOf({ clientX: 3, clientY: 4 })).toEqual({ x: 3, y: 4 });
  });

  it('owns only the pointer it started with', () => {
    const gesture = beginGesture(down);
    expect(ownsPointer(gesture, { pointerId: 7 })).toBe(true);
    expect(ownsPointer(gesture, { pointerId: 8 })).toBe(false);
    expect(ownsPointer(null, { pointerId: 7 })).toBe(false);
    expect(ownsPointer(undefined, { pointerId: 7 })).toBe(false);
  });

  it('is pulled only past the drag threshold, counting the page scroll when given', () => {
    const gesture = beginGesture(down);
    expect(pulled(gesture, { x: 102, y: 201 })).toBe(false);
    expect(pulled(gesture, { x: 103, y: 201 })).toBe(true);
    expect(pulled(gesture, { x: 100, y: 200 }, 4)).toBe(true);
    expect(pulled(gesture, { x: 100, y: 200 }, 3)).toBe(false);
    expect(pulled(gesture, { x: 97, y: 200 })).toBe(false);
    expect(pulled(gesture, { x: 96, y: 200 })).toBe(true);
  });

  it('measures the distance from the start and adds the scroll to the vertical one', () => {
    const gesture = beginGesture(down);
    gesture.last = { x: 130, y: 180 };
    expect(gestureDelta(gesture, 0)).toEqual({ dx: 30, dy: -20 });
    expect(gestureDelta(gesture, 25)).toEqual({ dx: 30, dy: 5 });
  });

  it('keeps the last point, places once and follows the edge with the same placer', () => {
    const gesture = beginGesture(down);
    const place = vi.fn();
    const follow = vi.fn();
    const edge: EdgeScroll = { ...IDLE_EDGE_SCROLL, follow };
    driveGesture(gesture, { x: 150, y: 260 }, edge, place);
    expect(gesture.last).toEqual({ x: 150, y: 260 });
    expect(place).toHaveBeenCalledTimes(1);
    expect(follow).toHaveBeenCalledWith(260, place);
  });
});
