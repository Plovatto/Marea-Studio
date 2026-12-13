import { useEffect } from 'react';

interface Shortcuts {
  undo: () => void;
  redo: () => void;
  move: (delta: -1 | 1) => void;
  deselect: () => void;
}

const isTyping = ({ target, altKey }: KeyboardEvent) =>
  target instanceof Element &&
  target.closest(altKey ? 'input, textarea, select' : 'input, textarea') !== null;

function actionFor(event: KeyboardEvent, shortcuts: Shortcuts) {
  if (event.key === 'Escape') return shortcuts.deselect;
  if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    return () => {
      shortcuts.move(event.key === 'ArrowUp' ? -1 : 1);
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
      if (isTyping(event)) return;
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
