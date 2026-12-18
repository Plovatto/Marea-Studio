import type { Offset } from '@marea/schema';
import type { Variables } from './theme.ts';

const OFFSET_WIDTH = 1200;
const MOVED = 'data-moved';
const X = '--mb-dx';
const Y = '--mb-dy';

export const offsetScale = (width: number) => Math.min(1, width / OFFSET_WIDTH);

const isMoved = (offset: Offset | undefined): offset is Offset =>
  offset !== undefined && (offset.x !== 0 || offset.y !== 0);

export function moved(offset: Offset | undefined) {
  if (!isMoved(offset)) return undefined;
  const style: Variables = { [X]: String(offset.x), [Y]: String(offset.y) };
  return { [MOVED]: '', style };
}

export function paintOffset(element: HTMLElement, offset: Offset) {
  if (!isMoved(offset)) {
    element.removeAttribute(MOVED);
    element.style.removeProperty(X);
    element.style.removeProperty(Y);
    return;
  }
  element.setAttribute(MOVED, '');
  element.style.setProperty(X, String(offset.x));
  element.style.setProperty(Y, String(offset.y));
}
