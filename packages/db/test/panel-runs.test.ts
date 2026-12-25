import { describe, expect, it } from 'vitest';
import {
  completePageRun,
  failPageRun,
  PANEL_RUN_PREFIX,
  readPageRun,
  startPageRun,
  type Context,
} from '../src/index.ts';
import { ana, clock, useSite } from './setup.ts';

const page = useSite('loja');

const DAY = '2026-01-01';
const LEASE = 150_000;
const REFUND_LIMIT = 3;
const EDITOR = 'request-editor-1';
const panelId = (number: number) => `${PANEL_RUN_PREFIX}request-${String(number)}`;

const start = (
  context: Context,
  requestId: string,
  overrides: Partial<Parameters<typeof startPageRun>[1]> = {},
) => {
  const base = { action: 'adjust', credits: 1, day: DAY, fallbackQuota: 30 } as const;
  return startPageRun(context, {
    ...base,
    requestId,
    liveSince: clock.now - LEASE,
    siteId: page.id,
    ...overrides,
  });
};

const fail = (context: Context, requestId: string) =>
  failPageRun(context, { requestId, error: 'ai.answer_invalid', refundLimit: REFUND_LIMIT });

describe('panel runs beside the editor runs', () => {
  it('lets panel questions run together and never takes the single slot of the editor', async () => {
    const owner = ana();

    expect(await start(owner, panelId(1), { exclusive: false })).toEqual({ kind: 'started' });
    expect(await start(owner, panelId(2), { exclusive: false })).toEqual({ kind: 'started' });
    expect(await start(owner, EDITOR)).toEqual({ kind: 'started' });
    expect(await start(owner, 'request-editor-2')).toEqual({ kind: 'busy' });
    expect(await start(owner, panelId(3), { exclusive: false })).toEqual({ kind: 'started' });
  });

  it('is not blocked by a running editor request, and says quota, not busy, when it fails', async () => {
    const owner = ana();
    await start(owner, EDITOR);

    expect(await start(owner, panelId(1), { exclusive: false })).toEqual({ kind: 'started' });
    expect(await start(owner, panelId(2), { exclusive: false, credits: 100 })).toEqual({
      kind: 'quota',
    });
  });

  it('keeps the stored result of the editor when a panel question completes', async () => {
    const owner = ana();
    await start(owner, EDITOR);
    await completePageRun(owner, { requestId: EDITOR, result: '{"calls":[]}' });
    await start(owner, panelId(1), { exclusive: false });

    await completePageRun(owner, {
      requestId: panelId(1),
      result: '{"intent":"unknown"}',
      keepOthers: true,
    });

    expect((await readPageRun(owner, EDITOR))?.result).toBe('{"calls":[]}');
    expect((await readPageRun(owner, panelId(1)))?.result).toBe('{"intent":"unknown"}');
  });

  it('still clears the other results when the editor completes, as before', async () => {
    const owner = ana();
    await start(owner, panelId(1), { exclusive: false });
    await completePageRun(owner, {
      requestId: panelId(1),
      result: '{"intent":"unknown"}',
      keepOthers: true,
    });
    await start(owner, EDITOR);

    await completePageRun(owner, { requestId: EDITOR, result: '{"calls":[]}' });

    expect((await readPageRun(owner, panelId(1)))?.result).toBeNull();
  });

  it('counts the refunds of the panel apart from the editor refunds', async () => {
    const owner = ana();
    for (const number of [1, 2, 3]) {
      await start(owner, panelId(number), { exclusive: false });
      expect((await fail(owner, panelId(number))).refunded).toBe(true);
    }
    await start(owner, panelId(4), { exclusive: false });
    await start(owner, EDITOR);

    expect((await fail(owner, panelId(4))).refunded).toBe(false);
    expect((await fail(owner, EDITOR)).refunded).toBe(true);
  });
});
