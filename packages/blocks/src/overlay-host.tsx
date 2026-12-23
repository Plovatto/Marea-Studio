import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

const STORAGE_PREFIX = 'marea.overlay.v1.';

export interface OverlayEntry {
  id: string;
  dialog: boolean;
  oncePerVisitor?: boolean;
  version?: string;
  arm?: (show: () => void) => () => void;
  render: (close: () => void) => ReactNode;
}

const keyOf = ({ id, version }: Pick<OverlayEntry, 'id' | 'version'>) =>
  version === undefined ? `${STORAGE_PREFIX}${id}` : `${STORAGE_PREFIX}${id}.${version}`;

function wasStored(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function remember(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    return;
  }
}

interface OverlayHostProps {
  entries: readonly OverlayEntry[];
  preview: boolean;
}

const FIRST_FOCUS = '[role="dialog"][tabindex="-1"]';

export const FOCUSABLE = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function OverlayHost({ entries, preview }: Readonly<OverlayHostProps>) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [earlier] = useState(() => new Map<string, boolean>());
  const host = useRef<HTMLDivElement>(null);
  const [covered, setCovered] = useState(false);
  const before = (key: string) => {
    const known = earlier.get(key);
    if (known !== undefined) return known;
    const stored = wasStored(key);
    earlier.set(key, stored);
    return stored;
  };
  const current = entries.find((entry) => {
    const key = keyOf(entry);
    return !closed.has(key) && (preview || !before(key));
  });
  const currentKey = current === undefined ? undefined : keyOf(current);
  const arm = current?.arm;
  const armRef = useRef(arm);
  const waiting =
    !preview && arm !== undefined && currentKey !== undefined && !shown.has(currentKey);
  const visible = current !== undefined && !waiting && (preview || !covered);
  const onShow = visible && current.oncePerVisitor === true;
  const isDialog = visible && current.dialog && !preview;

  const close = useCallback(() => {
    if (preview || currentKey === undefined) return;
    remember(currentKey);
    setClosed((after) => new Set(after).add(currentKey));
  }, [preview, currentKey]);

  useEffect(() => {
    armRef.current = arm;
  });

  useEffect(() => {
    const site = host.current?.closest('.mb-site');
    if (!site) return undefined;
    const sync = () => {
      setCovered(site.hasAttribute('inert'));
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(site, { attributes: true, attributeFilter: ['inert'] });
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!waiting) return undefined;
    return armRef.current?.(() => {
      setShown((after) => (after.has(currentKey) ? after : new Set(after).add(currentKey)));
    });
  }, [waiting, currentKey]);

  useEffect(() => {
    const covering = host.current?.closest('.mb-site')?.hasAttribute('inert') === true;
    if (!preview && onShow && !covering && currentKey !== undefined) remember(currentKey);
  }, [preview, onShow, currentKey]);

  useEffect(() => {
    if (!isDialog) return undefined;
    const opener = document.activeElement;
    const first =
      host.current?.querySelector<HTMLElement>(FIRST_FOCUS) ??
      host.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener instanceof HTMLElement && opener.isConnected && opener.closest('[inert]') === null)
        opener.focus({ preventScroll: true });
    };
  }, [isDialog, currentKey, close]);

  return (
    <div className="mb-overlays" ref={host}>
      {preview
        ? entries.map((entry) => <Fragment key={keyOf(entry)}>{entry.render(close)}</Fragment>)
        : visible && current.render(close)}
    </div>
  );
}
