import { Button } from '@marea/ui';
import type { Ref } from 'react';

interface AskOpenerProps {
  opener: Ref<HTMLButtonElement>;
  busy: boolean;
  onAsk: () => void;
  label: string;
}

export function AskOpener({ opener, busy, onAsk, label }: Readonly<AskOpenerProps>) {
  return (
    <Button ref={opener} size="sm" variant="secondary" disabled={busy} onClick={onAsk}>
      {label}
    </Button>
  );
}
