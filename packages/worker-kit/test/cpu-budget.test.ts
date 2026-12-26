import { describe, expect, it } from 'vitest';
import { assertCpuBudget, type CpuClock } from '../src/testing.ts';

function virtualTime() {
  let time = 0;
  const clock: CpuClock = {
    now: () => Promise.resolve(time),
    calm: () => Promise.resolve(),
  };
  return {
    clock,
    spend: (ms: number) => {
      time += ms;
    },
  };
}

describe('assertCpuBudget', () => {
  it('passes for cheap work', async () => {
    const { clock, spend } = virtualTime();

    await expect(
      assertCpuBudget(() => {
        spend(0.1);
      }, clock),
    ).resolves.toBeUndefined();
  });

  it('passes just under the budget and fails just over it', async () => {
    const under = virtualTime();
    const over = virtualTime();

    await expect(
      assertCpuBudget(() => {
        under.spend(6.9);
      }, under.clock),
    ).resolves.toBeUndefined();
    await expect(
      assertCpuBudget(() => {
        over.spend(7.1);
      }, over.clock),
    ).rejects.toThrow(/CPU budget/);
  });

  it('ignores a slow spell that does not last', async () => {
    const { clock, spend } = virtualTime();
    let calls = 0;

    await expect(
      assertCpuBudget(() => {
        calls += 1;
        spend(calls <= 11 ? 50 : 0.1);
      }, clock),
    ).resolves.toBeUndefined();
  });

  it('ignores isolated slow outliers among fast runs', async () => {
    const { clock, spend } = virtualTime();
    let calls = 0;

    await expect(
      assertCpuBudget(() => {
        calls += 1;
        spend(calls % 13 === 0 ? 50 : 0.1);
      }, clock),
    ).resolves.toBeUndefined();
  });

  it('fails for work above the budget', async () => {
    const { clock, spend } = virtualTime();

    await expect(
      assertCpuBudget(() => {
        spend(20);
      }, clock),
    ).rejects.toThrow(/CPU budget/);
  });

  it('measures with the wall clock when no clock is given', async () => {
    await expect(assertCpuBudget(() => 1)).resolves.toBeUndefined();
  });
});
