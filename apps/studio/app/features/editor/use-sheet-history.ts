import { useCallback, useEffect, useRef } from 'react';
import { useLatest } from './use-latest.ts';

const MARK = 'mareaSheet';

const marked = () => {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null && Reflect.get(state, MARK) === true;
};

const withMark = (): Record<string, unknown> => {
  const base: unknown = window.history.state;
  const copy: Record<string, unknown> =
    typeof base === 'object' && base !== null ? { ...base } : {};
  return { ...copy, [MARK]: true };
};

export function useSheetHistory(onBack: () => void) {
  const latest = useLatest(onBack);
  const open = useRef(false);

  useEffect(() => {
    const onPop = () => {
      if (!open.current) return;
      open.current = false;
      latest.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, [latest]);

  const enter = useCallback(() => {
    if (open.current) return;
    open.current = true;
    window.history.pushState(
      withMark(),
      '',
      `${window.location.pathname}${window.location.search}#sheet`,
    );
  }, []);

  const leave = useCallback(() => {
    if (!open.current) return;
    open.current = false;
    if (marked()) window.history.back();
  }, []);

  return { enter, leave };
}
