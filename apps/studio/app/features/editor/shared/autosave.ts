import type { Site } from '@marea/schema';
import { z } from 'zod';

const savedSchema = z.object({ rev: z.int().min(1) });

export const DEBOUNCE_MS = 3000;
export const FIRST_RETRY_MS = 2000;
const MAX_RETRY_MS = 30_000;

export type SaveResult =
  { type: 'saved'; rev: number } | { type: 'offline' | 'conflict' | 'failed' | 'signedOut' };

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | Exclude<SaveResult['type'], 'saved'>;

export type Send = (site: Site, rev: number) => Promise<SaveResult>;

interface AutosaveOptions {
  site: Site;
  rev: number;
  send: Send;
  onStatus: (status: SaveStatus) => void;
}

export function createAutosave({ site, rev, send, onStatus }: AutosaveOptions) {
  let latest = site;
  let saved = site;
  let savedRev = rev;
  let pending: { site: Site; rev: number } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retry = FIRST_RETRY_MS;
  let stopped = false;
  let holds = 0;
  const waiting: (() => void)[] = [];

  const schedule = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (holds === 0) void flush();
    }, delay);
  };

  function changed(next: Site) {
    latest = next;
    if (stopped || pending) return;
    clearTimeout(timer);
    if (latest === saved) {
      onStatus('saved');
      return;
    }
    onStatus('unsaved');
    schedule(DEBOUNCE_MS);
  }

  let sending: Promise<void> | undefined;

  const flush = () =>
    (sending ??= deliver().finally(() => {
      sending = undefined;
    }));

  async function deliver() {
    pending ??= { site: latest, rev: savedRev };
    onStatus('saving');
    const result = await send(pending.site, pending.rev);
    if (result.type === 'saved') {
      saved = pending.site;
      savedRev = result.rev;
      pending = undefined;
      retry = FIRST_RETRY_MS;
      changed(latest);
      return;
    }
    onStatus(result.type);
    if (result.type !== 'offline') {
      stopped = true;
      return;
    }
    if (stopped) return;
    schedule(retry);
    retry = Math.min(retry * 2, MAX_RETRY_MS);
  }

  const whenFree = () =>
    holds === 0
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          waiting.push(resolve);
        });

  async function settle() {
    await whenFree();
    while (!stopped && (pending || latest !== saved)) {
      clearTimeout(timer);
      await flush();
      if (pending) return undefined;
    }
    return stopped ? undefined : savedRev;
  }

  function hold() {
    holds += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds -= 1;
      if (holds > 0) return;
      for (const resume of waiting.splice(0)) resume();
      if (!stopped && !pending && latest !== saved) schedule(0);
    };
  }

  function adopt(nextRev: number, apply: (site: Site) => Site) {
    const clean = latest === saved;
    savedRev = nextRev;
    saved = apply(saved);
    latest = clean ? saved : apply(latest);
    return latest;
  }

  return {
    changed,
    settle,
    hold,
    adopt,
    dirty: () => latest !== saved,
    dispose: () => {
      stopped = true;
      clearTimeout(timer);
      for (const resume of waiting.splice(0)) resume();
    },
  };
}

export const sendDraft =
  (url: string): Send =>
  async (site, rev) => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rev, site }),
      });
      if (response.type === 'opaqueredirect') return { type: 'signedOut' };
      if (response.status === 409) return { type: 'conflict' };
      if (response.status === 429 || response.status >= 500) return { type: 'offline' };
      if (!response.ok) return { type: 'failed' };
      const saved = savedSchema.safeParse(await response.json());
      return saved.success ? { type: 'saved', rev: saved.data.rev } : { type: 'failed' };
    } catch {
      return { type: 'offline' };
    }
  };
