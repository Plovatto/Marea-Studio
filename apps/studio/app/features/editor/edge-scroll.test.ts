import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEdgeScroll, edgeStep, IDLE_EDGE_SCROLL } from './edge-scroll.ts';

describe('edgeStep', () => {
  it('is zero away from both edges', () => {
    expect(edgeStep(300, 100, 700)).toBe(0);
    expect(edgeStep(164, 100, 700)).toBe(0);
    expect(edgeStep(636, 100, 700)).toBe(0);
  });

  it('grows towards the edge and is capped', () => {
    expect(edgeStep(150, 100, 700)).toBe(-4);
    expect(edgeStep(100, 100, 700)).toBe(-18);
    expect(edgeStep(20, 100, 700)).toBe(-18);
    expect(edgeStep(650, 100, 700)).toBe(4);
    expect(edgeStep(700, 100, 700)).toBe(18);
    expect(edgeStep(900, 100, 700)).toBe(18);
  });
});

describe('createEdgeScroll', () => {
  let scroller: HTMLElement;
  let frames: (() => void)[];

  const runFrame = () => {
    const next = frames.shift();
    next?.();
  };

  beforeEach(() => {
    frames = [];
    scroller = document.createElement('div');
    scroller.getBoundingClientRect = () => new DOMRect(0, 100, 390, 600);
    Object.defineProperty(scroller, 'scrollTop', {
      value: 200,
      writable: true,
      configurable: true,
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(() => {
        callback(0);
      });
      return frames.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      frames = [];
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('scrolls while the finger sits at the bottom edge and replays the drag each time', () => {
    const edge = createEdgeScroll(() => scroller);
    const replay = vi.fn();
    edge.begin();
    edge.follow(700, replay);
    runFrame();
    expect(scroller.scrollTop).toBe(218);
    expect(edge.offset()).toBe(18);
    expect(replay).toHaveBeenCalledTimes(1);
    runFrame();
    expect(edge.offset()).toBe(36);
    expect(replay).toHaveBeenCalledTimes(2);
  });

  it('does not replay when the page cannot scroll any further', () => {
    const edge = createEdgeScroll(() => scroller);
    const replay = vi.fn();
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => 5,
      set: () => undefined,
      configurable: true,
    });
    edge.begin();
    edge.follow(110, replay);
    runFrame();
    expect(replay).not.toHaveBeenCalled();
  });

  it('does not scroll or replay in the middle of the page', () => {
    const edge = createEdgeScroll(() => scroller);
    const replay = vi.fn();
    edge.begin();
    edge.follow(400, replay);
    runFrame();
    expect(scroller.scrollTop).toBe(200);
    expect(replay).not.toHaveBeenCalled();
  });

  it('stops its loop when the drag ends', () => {
    const edge = createEdgeScroll(() => scroller);
    const replay = vi.fn();
    edge.begin();
    edge.follow(700, replay);
    edge.end();
    expect(frames).toHaveLength(0);
    expect(replay).not.toHaveBeenCalled();
  });

  it('is inert when auto-scroll is off', () => {
    IDLE_EDGE_SCROLL.begin();
    IDLE_EDGE_SCROLL.follow(900, () => {
      throw new Error('replayed');
    });
    expect(IDLE_EDGE_SCROLL.offset()).toBe(0);
    IDLE_EDGE_SCROLL.end();
    expect(frames).toHaveLength(0);
  });
});
