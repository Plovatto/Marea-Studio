import { useEffect, useRef } from 'react';
import { useLatest } from './use-latest.ts';

const LATEST_MS = 250;

interface AfterPaint<Value> {
  schedule: (value: Value) => void;
  flush: () => void;
  cancel: () => void;
}

export function useAfterPaint<Value>(apply: (value: Value) => void): AfterPaint<Value> {
  const pending = useRef<{ value: Value } | null>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const late = useRef(0);
  const latest = useLatest(apply);

  const stop = () => {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
    clearTimeout(late.current);
    frame.current = 0;
    timer.current = 0;
    late.current = 0;
  };

  const flush = () => {
    stop();
    const next = pending.current;
    pending.current = null;
    if (next) latest.current(next.value);
  };

  const cancel = () => {
    stop();
    pending.current = null;
  };

  const schedule = (value: Value) => {
    pending.current = { value };
    if (frame.current || timer.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      timer.current = window.setTimeout(flush, 0);
    });
    late.current = window.setTimeout(flush, LATEST_MS);
  };

  useEffect(
    () => () => {
      stop();
    },
    [],
  );

  return { schedule, flush, cancel };
}
