import { useEffect } from 'react';

interface Shortcuts {
  undo: () => void;
  redo: () => void;
  move: (delta: -1 | 1) => void;
  deselect: () => void;
}

const TYPING = 'input:not([type="range"], [type="color"]), textarea';

const isTyping = ({ target, altKey }: KeyboardEvent) =>
  target instanceof Element && target.closest(altKey ? 'input, textarea, select' : TYPING) !== null;

export function arrowDelta({ altKey, key }: { altKey: boolean; key: string }) {
  if (!altKey || (key !== 'ArrowUp' && key !== 'ArrowDown')) return undefined;
  return key === 'ArrowUp' ? -1 : 1;
}

function actionFor(event: KeyboardEvent, shortcuts: Shortcuts) {
  if (event.key === 'Escape') return shortcuts.deselect;
  const delta = arrowDelta(event);
  if (delta) {
    return () => {
      shortcuts.move(delta);
    };
  }
  if (!event.ctrlKey && !event.metaKey) return undefined;
  const key = event.key.toLowerCase();
  if (key === 'y') return shortcuts.redo;
  if (key === 'z') return event.shiftKey ? shortcuts.redo : shortcuts.undo;
  return undefined;
}

export function useShortcuts(shortcuts: Shortcuts) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isTyping(event)) return;
      const action = actionFor(event, shortcuts);
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  });
}
