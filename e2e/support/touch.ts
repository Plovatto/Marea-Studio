import type { Page } from '@playwright/test';

export interface Point {
  x: number;
  y: number;
}

export const line = (from: Point, to: Point, steps = 8): Point[] =>
  Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    y: from.y + ((to.y - from.y) * step) / steps,
  }));

const pause = (page: Page, ms: number) =>
  page.evaluate((delay) => new Promise<void>((done) => setTimeout(done, delay)), ms);

export async function finger(page: Page, path: readonly Point[], hold = 0, rest = 0, pace = 0) {
  const [start, ...moves] = path;
  if (!start) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  if (hold > 0) await pause(page, hold);
  for (const point of moves) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
    if (pace > 0) await pause(page, pace);
  }
  if (rest > 0) await pause(page, rest);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
