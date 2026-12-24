import { createTranslator, subscribe, type Locale } from '@marea/i18n';
import type { RefObject } from 'react';
import type { CheckPhase } from './use-visitor-check.ts';

const t = createTranslator(subscribe);

const CHECK_TEXT = {
  loading: 'checking',
  expired: 'expired',
  failed: 'checkFailed',
  ready: undefined,
} as const satisfies Record<CheckPhase, string | undefined>;

interface CheckAreaProps {
  lang: Locale;
  slot: RefObject<HTMLDivElement | null>;
  phase: CheckPhase;
  sending: boolean;
  onRetry: () => void;
}

export function CheckArea({ lang, slot, phase, sending, onRetry }: Readonly<CheckAreaProps>) {
  const checkText = CHECK_TEXT[phase];
  const status = sending ? t(lang, 'sending') : checkText && t(lang, checkText);
  return (
    <>
      <div ref={slot} className="mb-subscribe-check" />
      <p className="mb-subscribe-status" role="status">
        {status}
      </p>
      {phase === 'failed' ? (
        <button type="button" className="mb-subscribe-retry" onClick={onRetry}>
          {t(lang, 'retry')}
        </button>
      ) : null}
    </>
  );
}
