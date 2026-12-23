import type { Language } from '@marea/schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { mountVisitorCheck, type VisitorCheck } from './visitor-check.ts';

export type CheckPhase = 'loading' | 'ready' | 'expired' | 'failed';

function nextPhase(previous: CheckPhase, ready: boolean, failed: boolean): CheckPhase {
  if (ready) return 'ready';
  if (failed) return 'failed';
  return previous === 'ready' || previous === 'expired' ? 'expired' : 'loading';
}

export function useVisitorCheck(frame: string, lang: Language) {
  const slot = useRef<HTMLDivElement>(null);
  const check = useRef<VisitorCheck | undefined>(undefined);
  const [phase, setPhase] = useState<CheckPhase>('loading');

  useEffect(() => {
    const container = slot.current;
    if (container === null) return undefined;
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
  }, [frame, lang]);

  const token = useCallback(() => check.current?.getToken(), []);
  const renew = useCallback(() => {
    check.current?.reset();
    setPhase('loading');
  }, []);

  return { slot, phase, token, renew };
}
