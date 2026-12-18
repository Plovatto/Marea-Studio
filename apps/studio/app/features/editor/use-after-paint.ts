import { useEffect, useLayoutEffect, useRef } from 'react';

export interface AfterPaint {
  schedule: (text: string) => void;
  flush: () => void;
  cancel: () => void;
}

export function useAfterPaint(apply: (text: string) => void): AfterPaint {
  const pending = useRef<string | null>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const latest = useRef(apply);

  useLayoutEffect(() => {
    latest.current = apply;
  });

  const stop = () => {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
    frame.current = 0;
    timer.current = 0;
  };

  const flush = () => {
    stop();
    const text = pending.current;
    pending.current = null;
    if (text !== null) latest.current(text);
  };

  const cancel = () => {
    stop();
    pending.current = null;
  };

  const schedule = (text: string) => {
    pending.current = text;
    if (frame.current || timer.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      timer.current = window.setTimeout(flush, 0);
    });
  };

  useEffect(
    () => () => {
      stop();
    },
    [],
  );

  return { schedule, flush, cancel };
}
