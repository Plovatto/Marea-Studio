import { useSyncExternalStore } from 'react';

const COMPACT_BELOW = 1024;

function subscribe(listener: () => void) {
  window.addEventListener('resize', listener);
  return () => {
    window.removeEventListener('resize', listener);
  };
}

const read = () => window.innerWidth < COMPACT_BELOW;

export function useCompact() {
  return useSyncExternalStore(subscribe, read, () => false);
}
