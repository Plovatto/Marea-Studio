const EDGE = 64;
const MAX_STEP = 18;

export interface EdgeScroll {
  begin: () => void;
  offset: () => number;
  follow: (clientY: number, replay: () => void) => void;
  end: () => void;
}

export const edgeStep = (clientY: number, top: number, bottom: number) => {
  const above = top + EDGE - clientY;
  if (above > 0) return -Math.min(MAX_STEP, Math.ceil((MAX_STEP * above) / EDGE));
  const below = clientY - (bottom - EDGE);
  if (below > 0) return Math.min(MAX_STEP, Math.ceil((MAX_STEP * below) / EDGE));
  return 0;
};

export const scrollerOf = (frame: HTMLElement | null) =>
  frame?.closest<HTMLElement>('[data-testid="canvas"]') ?? null;

export const IDLE_EDGE_SCROLL: EdgeScroll = {
  begin: () => undefined,
  offset: () => 0,
  follow: () => undefined,
  end: () => undefined,
};

export function createEdgeScroll(find: () => HTMLElement | null): EdgeScroll {
  let origin = 0;
  let pointerY = 0;
  let replay: (() => void) | null = null;
  let frameId = 0;

  const tick = () => {
    const scroller = find();
    if (!scroller || !replay) {
      frameId = 0;
      return;
    }
    const rect = scroller.getBoundingClientRect();
    const step = edgeStep(pointerY, rect.top, rect.bottom);
    if (step !== 0) {
      const before = scroller.scrollTop;
      scroller.scrollTop = before + step;
      if (scroller.scrollTop !== before) replay();
    }
    frameId = window.requestAnimationFrame(tick);
  };

  return {
    begin: () => {
      origin = find()?.scrollTop ?? 0;
    },
    offset: () => (find()?.scrollTop ?? origin) - origin,
    follow: (clientY, next) => {
      pointerY = clientY;
      replay = next;
      if (frameId === 0) frameId = window.requestAnimationFrame(tick);
    },
    end: () => {
      replay = null;
      if (frameId !== 0) window.cancelAnimationFrame(frameId);
      frameId = 0;
    },
  };
}
