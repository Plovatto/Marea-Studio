import { describe, expect, it } from 'vitest';
import { assertCpuBudget } from '../src/testing.ts';

function burn(): number {
  let total = 0;
  for (let index = 0; index < 10_000_000; index += 1) total = (total + index) % 1_000_003;
  return total;
}

describe('assertCpuBudget', () => {
  it('passes for cheap work', async () => {
    await expect(assertCpuBudget(() => 1)).resolves.toBeUndefined();
  });

  it('ignores a slow spell that does not last', async () => {
    let calls = 0;

    await expect(
      assertCpuBudget(() => {
        calls += 1;
        return calls <= 11 ? burn() : 1;
      }),
    ).resolves.toBeUndefined();
  });

  it('ignores isolated slow outliers among fast runs', async () => {
    let calls = 0;

    await expect(
      assertCpuBudget(() => {
        calls += 1;
        return calls % 13 === 0 ? burn() : 1;
      }),
    ).resolves.toBeUndefined();
  });

  it('fails for work above the budget', async () => {
    await expect(assertCpuBudget(burn)).rejects.toThrow(/CPU budget/);
  }, 30_000);
});
