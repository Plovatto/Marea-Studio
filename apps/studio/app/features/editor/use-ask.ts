import { useEffect, useRef, useState } from 'react';

export function useAsk() {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (asking) group.current?.querySelector<HTMLElement>('input, button')?.focus();
  }, [asking]);

  const close = () => {
    setAsking(false);
    queueMicrotask(() => opener.current?.focus());
  };

  return {
    asking,
    ask: () => {
      setAsking(true);
    },
    close,
    opener,
    group,
  };
}
