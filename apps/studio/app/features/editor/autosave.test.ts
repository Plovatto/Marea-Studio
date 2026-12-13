import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAutosave,
  DEBOUNCE_MS,
  FIRST_RETRY_MS,
  sendDraft,
  type SaveResult,
  type SaveStatus,
} from './autosave.ts';
import { toggleHidden } from './ops.ts';
import { defaultSite } from '../../sites/default-site.ts';

const site = defaultSite('Loja', 'pt-BR');
const changed = toggleHidden(site, 'hero000001');
const again = toggleHidden(changed, 'cta0000001');

function setup(...results: SaveResult[]) {
  const statuses: SaveStatus[] = [];
  const send = vi.fn((_site, rev: number) =>
    Promise.resolve(results.shift() ?? { type: 'saved' as const, rev: rev + 1 }),
  );
  const autosave = createAutosave({
    site,
    rev: 1,
    send,
    onStatus: (status) => statuses.push(status),
  });
  return { autosave, send, statuses };
}

const wait = (ms = DEBOUNCE_MS) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('autosave', () => {
  it('saves ten quick edits once', async () => {
    const { autosave, send, statuses } = setup();

    for (let edit = 0; edit < 10; edit += 1) {
      autosave.changed(edit % 2 ? site : changed);
      await wait(100);
    }
    autosave.changed(changed);
    await wait();

    expect(send.mock.calls).toEqual([[changed, 1]]);
    expect(statuses.at(-1)).toBe('saved');
    expect(autosave.dirty()).toBe(false);
  });

  it('saves nothing when the change was undone', async () => {
    const { autosave, send } = setup();

    autosave.changed(changed);
    autosave.changed(site);
    await wait();

    expect(send).not.toHaveBeenCalled();
  });

  it('settles by saving at once and answering the saved rev', async () => {
    const { autosave, send } = setup();
    autosave.changed(changed);

    await expect(autosave.settle()).resolves.toBe(2);
    await wait();

    expect(send.mock.calls).toEqual([[changed, 1]]);
  });

  it('settles with the current rev when nothing is pending', async () => {
    const { autosave, send } = setup();

    await expect(autosave.settle()).resolves.toBe(1);

    expect(send).not.toHaveBeenCalled();
  });

  it.each(['offline', 'conflict', 'failed'] as const)(
    'does not settle when the save is %s',
    async (type) => {
      const { autosave } = setup({ type });
      autosave.changed(changed);

      await expect(autosave.settle()).resolves.toBeUndefined();
      autosave.dispose();
    },
  );

  it('uses the new rev for the next save', async () => {
    const { autosave, send } = setup();

    autosave.changed(changed);
    await wait();
    autosave.changed(again);
    await wait();

    expect(send.mock.calls[1]).toEqual([again, 2]);
  });

  it('retries the same request after losing the connection, then saves the newer edit', async () => {
    const { autosave, send } = setup({ type: 'offline' });

    autosave.changed(changed);
    await wait();
    autosave.changed(again);
    await wait(FIRST_RETRY_MS);
    await wait();

    expect(send.mock.calls).toEqual([
      [changed, 1],
      [changed, 1],
      [again, 2],
    ]);
  });

  it.each(['conflict', 'failed', 'signedOut'] as const)('stops after %s', async (type) => {
    const { autosave, send, statuses } = setup({ type });

    autosave.changed(changed);
    await wait();
    autosave.changed(again);
    await wait(60_000);

    expect(send).toHaveBeenCalledTimes(1);
    expect(statuses.at(-1)).toBe(type);
    expect(autosave.dirty()).toBe(true);
  });
});

describe('draft request', () => {
  it.each([
    [409, 'conflict'],
    [429, 'offline'],
    [500, 'offline'],
    [400, 'failed'],
    [404, 'failed'],
  ])('reads status %i as %s', async (status, type) => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status })));

    await expect(sendDraft('/draft')(site, 1)).resolves.toEqual({ type });
  });

  it('reads the new rev, a redirect and a network error', async () => {
    const send = sendDraft('/draft');

    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ rev: 2 })));
    await expect(send(site, 1)).resolves.toEqual({ type: 'saved', rev: 2 });

    vi.stubGlobal('fetch', () => Promise.resolve({ type: 'opaqueredirect' }));
    await expect(send(site, 1)).resolves.toEqual({ type: 'signedOut' });

    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    await expect(send(site, 1)).resolves.toEqual({ type: 'offline' });
  });
});
