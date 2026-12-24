import { expect, test, type Locator, type Page } from '@playwright/test';
import { centerOf, openEditor, placeOf, TARGETS } from '../support/items.ts';

test.use({ hasTouch: true });

const toolbar = (page: Page) => page.getByRole('toolbar', { name: /^Tools for item \d+$/ });

interface Point {
  x: number;
  y: number;
}

async function fingerDrag(page: Page, from: Point, to: Point) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= 8; step += 1) {
    const at = {
      x: from.x + ((to.x - from.x) * step) / 8,
      y: from.y + ((to.y - from.y) * step) / 8,
    };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const scrolled = (page: Page) =>
  page.getByTestId('canvas').evaluate((node) => ({ top: node.scrollTop, left: node.scrollLeft }));

async function dragOn(page: Page, item: Locator) {
  const middle = await centerOf(item);
  const before = await scrolled(page);
  await fingerDrag(page, middle, { x: middle.x + 40, y: middle.y + 60 });
  return { before, after: await scrolled(page) };
}

test('a selected item follows a finger without scrolling the canvas, and an unselected one does not move', async ({
  page,
}) => {
  await openEditor(page, 'item-touch');
  const [{ selector }] = TARGETS;
  const item = page.locator(selector).first();

  await dragOn(page, item);
  expect((await placeOf(item)).moved).toBe(false);

  await item.locator('[data-field]').first().tap();
  await expect(toolbar(page)).toBeVisible();
  await expect(item).toHaveCSS('touch-action', 'none');
  await expect(page.locator(selector).nth(1)).toHaveCSS('touch-action', 'auto');

  const second = await dragOn(page, item);
  await expect.poll(() => placeOf(item)).toMatchObject({ moved: true });
  const placed = await placeOf(item);
  expect(placed.x).toBeGreaterThan(0);
  expect(placed.y).toBeGreaterThan(0);
  expect(second.after).toEqual(second.before);
});

test('the handle on the bar drags the item with a finger', async ({ page }) => {
  await openEditor(page, 'item-handle');
  const item = page.locator(TARGETS[0].selector).first();

  await item.locator('[data-field]').first().tap();
  const grip = toolbar(page).locator('[data-grip]');
  await expect(grip).toBeVisible();
  const handle = await centerOf(grip);
  const before = await scrolled(page);
  await fingerDrag(page, handle, { x: handle.x + 30, y: handle.y + 50 });

  await expect.poll(() => placeOf(item)).toMatchObject({ moved: true });
  expect(await scrolled(page)).toEqual(before);
});
