import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export function useLatest<T>(value: T): RefObject<T> {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

type Handlers<T> = { [K in keyof T]: (...args: never[]) => unknown };

export function useStableHandlers<T extends Handlers<T>>(handlers: T): T {
  const latest = useLatest(handlers);
  const [stable] = useState(() => {
    const forward = (key: keyof T) =>
      ((...args: never[]) => latest.current[key](...args)) as T[keyof T];
    const forwarded = {} as T;
    for (const key of Object.keys(handlers) as (keyof T)[]) forwarded[key] = forward(key);
    return forwarded;
  });
  return stable;
}
