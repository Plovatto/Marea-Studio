import { beforeAll, describe, expect, it } from 'vitest';

const CPU_BUDGET_MS = 7;
const WARMUP_RUNS = 3;
const RUNS = 5;
const BATCHES = 120;
const MIN_BATCHES = 5;
const MEASURING_MS = 8000;
const CALM_MS = 25;
const WARM_UP_MS = 180_000;

export const cspDirective = (response: Response, name: string) =>
  (response.headers.get('content-security-policy') ?? '')
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `));

export interface CpuClock {
  now: () => Promise<number>;
  calm: () => Promise<void>;
}

const wallClock: CpuClock = {
  now: () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve(performance.now());
      }, 0);
    }),
  calm: () =>
    new Promise((resolve) => {
      setTimeout(resolve, CALM_MS);
    }),
};

async function batchAverage(run: () => unknown, clock: CpuClock): Promise<number> {
  const start = await clock.now();
  for (let index = 0; index < RUNS; index += 1) await run();
  return ((await clock.now()) - start) / RUNS;
}

export async function assertCpuBudget(
  run: () => unknown,
  clock: CpuClock = wallClock,
): Promise<void> {
  for (let index = 0; index < WARMUP_RUNS; index += 1) await run();
  const start = await clock.now();
  let fastest = await batchAverage(run, clock);
  for (let batch = 1; batch < BATCHES && fastest > CPU_BUDGET_MS; batch += 1) {
    if (batch >= MIN_BATCHES && (await clock.now()) - start > MEASURING_MS) break;
    await clock.calm();
    fastest = Math.min(fastest, await batchAverage(run, clock));
  }
  if (fastest > CPU_BUDGET_MS) {
    throw new Error(`CPU budget exceeded: ${fastest.toFixed(1)} ms > ${String(CPU_BUDGET_MS)} ms`);
  }
}

interface Fetching {
  fetch: (request: Request) => Promise<Response>;
}

export function warmUpWorker(worker: Fetching) {
  beforeAll(async () => {
    await worker.fetch(new Request('https://example.test/_health'));
  }, WARM_UP_MS);
}

export function describeHealthRoute(worker: Fetching) {
  const request = () => worker.fetch(new Request('https://example.test/_health'));

  describe('health route', () => {
    warmUpWorker(worker);

    it('answers ok', async () => {
      const response = await request();

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: 'ok' });
    });

    it('stays within the CPU budget', async () => {
      await expect(assertCpuBudget(request)).resolves.toBeUndefined();
    });
  });
}
