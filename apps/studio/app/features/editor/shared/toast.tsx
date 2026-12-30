import { useEffect, useRef, useState } from 'react';

const TOAST_MS = 2400;

export function useToast() {
  const [message, setMessage] = useState('');
  const timer = useRef(0);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const flash = (next: string) => {
    clearTimeout(timer.current);
    setMessage(next);
    timer.current = window.setTimeout(() => {
      setMessage('');
    }, TOAST_MS);
  };

  return { message, flash };
}

export function Toast({ message }: Readonly<{ message: string }>) {
  if (!message) return null;
  return (
    <div
      aria-hidden="true"
      className="animate-pop motion-reduce:animate-none absolute bottom-[22px] left-1/2 z-[14] -translate-x-1/2 w-max max-w-[calc(100vw-2rem)] rounded-[18px] bg-ink px-4 py-[9px] text-center text-[12.5px] text-surface shadow-[0_12px_30px_rgba(0,0,0,0.25)]"
    >
      {message}
    </div>
  );
}
