import type { HTMLAttributes } from 'react';
import type { Box } from './use-part-box.ts';

const HALF = 22;

type HandleEvents = Pick<
  HTMLAttributes<HTMLSpanElement>,
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture'
>;

interface MoveHandleProps {
  box: Box;
  frameWidth: number;
  events: HandleEvents;
}

export function MoveHandle({ box, frameWidth, events }: Readonly<MoveHandleProps>) {
  const left = Math.min(Math.max(box.left, HALF), Math.max(HALF, frameWidth - HALF));
  const top = Math.max(box.top, HALF);
  return (
    <span
      aria-hidden="true"
      data-edit-ui
      data-move-handle
      {...events}
      style={{ left, top }}
      className="absolute z-[15] grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full bg-[#1b1a1f] text-lg leading-none text-white ring-2 ring-white select-none active:cursor-grabbing"
    >
      ✥
    </span>
  );
}
