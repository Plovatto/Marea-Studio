import { useSyncExternalStore } from 'react';

const DRAWER_QUERY = '(max-width: 1023px)';

const watchDrawer = (notify: () => void) => {
  const query = window.matchMedia(DRAWER_QUERY);
  query.addEventListener('change', notify);
  return () => {
    query.removeEventListener('change', notify);
  };
};

export const useDrawerLayout = () =>
  useSyncExternalStore(
    watchDrawer,
    () => window.matchMedia(DRAWER_QUERY).matches,
    () => false,
  );
