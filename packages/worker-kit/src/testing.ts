import { describe, expect, it } from 'vitest';

const CPU_BUDGET_MS = 7;
const WARMUP_RUNS = 3;
const RUNS = 5;
const BATCHES = 40;
const CLEARLY_OVER_FACTOR = 2;
const CLEARLY_OVER_AFTER_BATCHES = 5;

function now(): Promise<number> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(performance.now());
    }, 0);
  });
}

async function batchAverage(run: () => unknown): Promise<number> {
  const start = await now();
  for (let index = 0; index < RUNS; index += 1) await run();
  return ((await now()) - start) / RUNS;
}

export async function assertCpuBudget(run: () => unknown): Promise<void> {
  for (let index = 0; index < WARMUP_RUNS; index += 1) await run();
  let fastest = await batchAverage(run);
  for (let batch = 1; batch < BATCHES && fastest > CPU_BUDGET_MS; batch += 1) {
    if (batch >= CLEARLY_OVER_AFTER_BATCHES && fastest > CPU_BUDGET_MS * CLEARLY_OVER_FACTOR) break;
    fastest = Math.min(fastest, await batchAverage(run));
  }
  if (fastest > CPU_BUDGET_MS) {
    throw new Error(`CPU budget exceeded: ${fastest.toFixed(1)} ms > ${String(CPU_BUDGET_MS)} ms`);
  }
}

export function describeHealthRoute(worker: { fetch: (request: Request) => Promise<Response> }) {
  const request = () => worker.fetch(new Request('https://example.test/_health'));

  describe('health route', () => {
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
