import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

const STORAGE_PREFIX = 'marea.overlay.v1.';

const overlayStorageKey = (id: string) => `${STORAGE_PREFIX}${id}`;

function wasDismissed(id: string): boolean {
  try {
    return localStorage.getItem(overlayStorageKey(id)) !== null;
  } catch {
    return false;
  }
}

function remember(id: string) {
  try {
    localStorage.setItem(overlayStorageKey(id), '1');
  } catch {
    return;
  }
}

export interface OverlayEntry {
  id: string;
  dialog: boolean;
  render: (close: () => void) => ReactNode;
}

interface OverlayHostProps {
  entries: readonly OverlayEntry[];
  preview: boolean;
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]';

export function OverlayHost({ entries, preview }: Readonly<OverlayHostProps>) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const host = useRef<HTMLDivElement>(null);
  const current = entries.find(
    (entry) => !closed.has(entry.id) && (preview || !wasDismissed(entry.id)),
  );
  const currentId = current?.id;
  const isDialog = current?.dialog === true;

  const close = useCallback(() => {
    if (preview || currentId === undefined) return;
    remember(currentId);
    setClosed((before) => new Set(before).add(currentId));
  }, [preview, currentId]);

  useEffect(() => {
    if (!isDialog) return undefined;
    const opener = document.activeElement;
    host.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [isDialog, currentId, close]);

  return (
    <div className="mb-overlays" ref={host}>
      {current?.render(close)}
    </div>
  );
}
