import type { Language } from '@marea/schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mountVisitorCheck, type VisitorCheck } from './visitor-check.ts';

export type CheckPhase = 'loading' | 'ready' | 'expired' | 'failed';

const SILENCE_MS = 20_000;

function nextPhase(previous: CheckPhase, ready: boolean, failed: boolean): CheckPhase {
  if (ready) return 'ready';
  if (failed) return 'failed';
  return previous === 'ready' || previous === 'expired' ? 'expired' : 'loading';
}

export function useVisitorCheck(frame: string, lang: Language, active = true) {
  const slot = useRef<HTMLDivElement>(null);
  const check = useRef<VisitorCheck | undefined>(undefined);
  const [phase, setPhase] = useState<CheckPhase>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const container = slot.current;
    if (!active || container === null) return undefined;
    const mounted = mountVisitorCheck({
      container,
      frame,
      lang,
      onChange: () => {
        const ready = check.current?.getToken() !== undefined;
        const failed = check.current?.getError() !== undefined;
        setPhase((previous) => nextPhase(previous, ready, failed));
      },
    });
    check.current = mounted;
    return () => {
      mounted.destroy();
      check.current = undefined;
    };
  }, [frame, lang, attempt, active]);

  useEffect(() => {
    if (!active || phase !== 'loading') return undefined;
    const timer = setTimeout(() => {
      setPhase((previous) => (previous === 'loading' ? 'failed' : previous));
    }, SILENCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [phase, attempt, active]);

  const token = useCallback(() => check.current?.getToken(), []);
  const renew = useCallback(() => {
    check.current?.reset();
    setPhase('loading');
  }, []);
  const retry = useCallback(() => {
    setPhase('loading');
    setAttempt((count) => count + 1);
  }, []);

  return { slot, phase, token, renew, retry };
}
