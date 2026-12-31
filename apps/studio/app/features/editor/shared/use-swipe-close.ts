import { useRef, useState, type PointerEvent } from 'react';

const CLOSE_DRAG = 96;

export function useSwipeClose(onClose: () => void) {
  const grab = useRef<{ pointer: number; y: number } | null>(null);
  const [drag, setDrag] = useState(0);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as Element).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = { pointer: event.pointerId, y: event.clientY };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = grab.current;
    if (current?.pointer !== event.pointerId) return;
    setDrag(Math.max(0, Math.round(event.clientY - current.y)));
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = grab.current;
    if (current?.pointer !== event.pointerId) return;
    grab.current = null;
    const far = event.clientY - current.y > CLOSE_DRAG;
    setDrag(0);
    if (far && event.type === 'pointerup') onClose();
  };

  return {
    drag,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
