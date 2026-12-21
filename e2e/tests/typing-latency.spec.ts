import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ui } from '../support/studio.ts';

const BENCHMARK = 'http://localhost:5175/perf/index.html';
const SECTIONS = 30;
const THROTTLE = 4;
const GOAL_MS = 50;
const REGRESSION_BOUND_MS = 110;
const RUNS = 3;
const KEY_GAP_MS = 40;
const WARM_UP = 'warm ';
const TYPED = 'the quick brown fox jumps over the lazy dog now';
const UNREPORTED_MS = 16;

interface Target {
  name: string;
  open: (page: Page) => Promise<Locator>;
}

const overlayBox = (page: Page) => page.getByTestId('frame').locator('textarea');

const TARGETS: Target[] = [
  {
    name: 'section heading on the canvas',
    open: async (page) => {
      await page.locator('section.mb-section').first().locator('h1').dblclick();
      return overlayBox(page);
    },
  },
  {
    name: 'title field in the side panel',
    open: async (page) => {
      await page.locator('section.mb-section').first().locator('h1').click();
      const field = page.locator('[data-inspector]').getByLabel(ui('fieldTitle'), { exact: true });
      await field.click();
      await field.press('End');
      return field;
    },
  },
  {
    name: 'free text on the canvas',
    open: async (page) => {
      await page.locator('[data-free-id="perftext100"]').dblclick();
      return overlayBox(page);
    },
  },
];

const quantile = (values: readonly number[], q: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)] ?? Number.POSITIVE_INFINITY;
};

function recordInteractions() {
  const durations = new Map<number, number>();
  const keep = (entries: PerformanceEntryList) => {
    for (const entry of entries as PerformanceEventTiming[]) {
      const id = entry.interactionId;
      if (id) durations.set(id, Math.max(durations.get(id) ?? 0, entry.duration));
    }
  };
  const observer = new PerformanceObserver((list) => {
    keep(list.getEntries());
  });
  const options: PerformanceObserverInit & { durationThreshold: number } = {
    type: 'event',
    durationThreshold: 16,
  };
  observer.observe(options);
  Object.assign(window, {
    interactionDurations: () => {
      keep(observer.takeRecords());
      observer.disconnect();
      return [...durations.values()];
    },
  });
}

const readInteractions = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { interactionDurations: () => number[] }).interactionDurations(),
  );

async function typingP95(browser: Browser, target: Target) {
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1440, height: 900 } });
  await page.goto(BENCHMARK);
  await expect(page.locator('section.mb-section')).toHaveCount(SECTIONS);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const entering = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().iterations !== Infinity,
      );
    await Promise.all(entering.map((animation) => animation.finished.catch(() => undefined)));
  });
  const box = await target.open(page);
  await expect(box).toBeFocused();
  const before = await box.inputValue();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await page.keyboard.type(WARM_UP, { delay: KEY_GAP_MS });
  await page.evaluate(recordInteractions);
  await page.keyboard.type(TYPED, { delay: KEY_GAP_MS });
  await expect(box).toHaveValue(`${before}${WARM_UP}${TYPED}`);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
  const reported = await readInteractions(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.close();
  const durations = [
    ...reported,
    ...Array<number>(Math.max(0, TYPED.length - reported.length)).fill(UNREPORTED_MS),
  ];
  return quantile(durations, 0.95);
}

for (const target of TARGETS) {
  test(`typing in the ${target.name} paints within ${String(REGRESSION_BOUND_MS)} ms at p95 with the CPU ${String(THROTTLE)}x slower`, async ({
    browser,
  }) => {
    const runs: number[] = [];
    for (let run = 0; run < RUNS; run++) runs.push(await typingP95(browser, target));
    const median = quantile(runs, 0.5);
    test
      .info()
      .annotations.push(
        { type: 'p95 per run (ms)', description: runs.join(', ') },
        { type: 'goal (ms)', description: `${String(GOAL_MS)} (met: ${String(median < GOAL_MS)})` },
      );
    expect(median, `p95 per run (ms): ${runs.join(', ')}`).toBeLessThan(REGRESSION_BOUND_MS);
  });
}
