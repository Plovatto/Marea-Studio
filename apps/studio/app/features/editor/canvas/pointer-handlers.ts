import type { FreeCanvasView } from '../free/index.ts';
import { both, type ItemMove } from '../move/index.ts';
import type { usePhoneCanvas } from '../phone/index.ts';

type Press = ReturnType<typeof usePhoneCanvas>['press'];

export const pointerHandlers = (
  free: FreeCanvasView['handlers'],
  items: ItemMove['handlers'],
  press: Press['handlers'],
) => ({
  ...free,
  onContextMenu: press.onContextMenu,
  onPointerMove: both(both(free.onPointerMove, items.onPointerMove), press.onPointerMove),
  onPointerUp: both(both(free.onPointerUp, items.onPointerUp), press.onPointerUp),
  onPointerCancel: both(both(free.onPointerCancel, items.onPointerCancel), press.onPointerCancel),
  onLostPointerCapture: both(free.onLostPointerCapture, items.onLostPointerCapture),
  onDragStart: both(free.onDragStart, items.onDragStart),
  onPointerOver: items.onPointerOver,
  onPointerLeave: items.onPointerLeave,
});
