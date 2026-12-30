import type { EdgeScroll } from './edge-scroll.ts';
import { isDrag } from './part-move.ts';

interface Point {
  x: number;
  y: number;
}

export interface Gesture {
  pointer: number;
  x: number;
  y: number;
  last: Point;
  dragged: boolean;
}

interface Pointing {
  clientX: number;
  clientY: number;
}

export const pointOf = (event: Pointing): Point => ({ x: event.clientX, y: event.clientY });

export function beginGesture(event: Pointing & { pointerId: number }): Gesture {
  const { x, y } = pointOf(event);
  return { pointer: event.pointerId, x, y, last: { x, y }, dragged: false };
}

export const ownsPointer = <G extends { pointer: number }>(
  gesture: G | null | undefined,
  event: { pointerId: number },
): gesture is G => gesture?.pointer === event.pointerId;

export const pulled = (gesture: Gesture, point: Point, scrolled = 0) =>
  isDrag(point.x - gesture.x, point.y - gesture.y + scrolled);

export const gestureDelta = (gesture: Gesture, scrolled: number) => ({
  dx: gesture.last.x - gesture.x,
  dy: gesture.last.y - gesture.y + scrolled,
});

export function driveGesture(gesture: Gesture, point: Point, edge: EdgeScroll, place: () => void) {
  gesture.last = point;
  place();
  edge.follow(point.y, place);
}
