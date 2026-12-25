import { useSyncExternalStore } from 'react';

const COMPACT_BELOW = 1024;

function subscribe(listener: () => void) {
  window.addEventListener('resize', listener);
  return () => {
    window.removeEventListener('resize', listener);
  };
}

const read = () => window.innerWidth;

export function useViewport() {
  const width = useSyncExternalStore(subscribe, read, () => COMPACT_BELOW);
  return { width, compact: width < COMPACT_BELOW };
}
