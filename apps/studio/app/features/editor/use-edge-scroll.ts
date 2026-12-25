import { useEffect, useMemo, type RefObject } from 'react';
import { createEdgeScroll, IDLE_EDGE_SCROLL, scrollerOf } from './edge-scroll.ts';

export function useEdgeScroll(frame: RefObject<HTMLElement | null>, enabled: boolean) {
  const edge = useMemo(
    () => (enabled ? createEdgeScroll(() => scrollerOf(frame.current)) : IDLE_EDGE_SCROLL),
    [frame, enabled],
  );
  useEffect(
    () => () => {
      edge.end();
    },
    [edge],
  );
  return edge;
}
