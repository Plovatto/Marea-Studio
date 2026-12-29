import { useId, useLayoutEffect, type RefObject } from 'react';

interface Host {
  sheet: CSSStyleSheet;
  entries: Map<string, string>;
  pending: boolean;
}

const hosts = new WeakMap<Document, Host>();

function hostOf(doc: Document): Host | undefined {
  const known = hosts.get(doc);
  if (known) return known;
  const view = doc.defaultView;
  if (!view || !('adoptedStyleSheets' in doc) || typeof view.CSSStyleSheet !== 'function') {
    return undefined;
  }
  const host = {
    sheet: new view.CSSStyleSheet(),
    entries: new Map<string, string>(),
    pending: false,
  };
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, host.sheet];
  hosts.set(doc, host);
  return host;
}

export function setStyleRules(doc: Document, owner: string, css: string | undefined) {
  const host = hostOf(doc);
  if (!host) return;
  if (css === undefined) host.entries.delete(owner);
  else host.entries.set(owner, css);
  if (host.pending) return;
  host.pending = true;
  queueMicrotask(() => {
    host.pending = false;
    host.sheet.replaceSync([...host.entries.values()].join('\n'));
  });
}

export function useStyleRules(frame: RefObject<HTMLElement | null>, css: string) {
  const owner = useId();
  useLayoutEffect(() => {
    const doc = frame.current?.ownerDocument;
    if (!doc || css === '') return undefined;
    setStyleRules(doc, owner, css);
    return () => {
      setStyleRules(doc, owner, undefined);
    };
  }, [frame, owner, css]);
}
