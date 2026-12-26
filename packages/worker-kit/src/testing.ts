import { beforeAll, describe, expect, it } from 'vitest';

const CPU_BUDGET_MS = 10;
const WARMUP_RUNS = 3;
const RUNS = 5;
const BATCHES = 120;
const MIN_BATCHES = 5;
const MEASURING_MS = 8000;
const CALM_MS = 25;
const WARM_UP_MS = 180_000;

function now(): Promise<number> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(performance.now());
    }, 0);
  });
}

async function calm(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, CALM_MS);
  });
}

async function batchAverage(run: () => unknown): Promise<number> {
  const start = await now();
  for (let index = 0; index < RUNS; index += 1) await run();
  return ((await now()) - start) / RUNS;
}

export async function assertCpuBudget(run: () => unknown): Promise<void> {
  for (let index = 0; index < WARMUP_RUNS; index += 1) await run();
  const start = await now();
  let fastest = await batchAverage(run);
  for (let batch = 1; batch < BATCHES && fastest > CPU_BUDGET_MS; batch += 1) {
    if (batch >= MIN_BATCHES && (await now()) - start > MEASURING_MS) break;
    await calm();
    fastest = Math.min(fastest, await batchAverage(run));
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
