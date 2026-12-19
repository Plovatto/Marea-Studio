import { expect, test, type Locator, type Page } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const placeOf = (element: Locator) =>
  element.evaluate((node) => {
    const holder = node.parentElement;
    if (!holder) throw new Error('no slot');
    const { style } = holder;
    return {
      x: style.getPropertyValue('--mb-free-x'),
      y: style.getPropertyValue('--mb-free-y'),
      w: style.getPropertyValue('--mb-free-w'),
    };
  });

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not drawn');
  return box;
}

const settled = (element: Locator) =>
  element.evaluate(async (node) => {
    const running = node
      .getAnimations({ subtree: true })
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(running.map((animation) => animation.finished));
  });

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

test('a free element follows the mouse, resizes from its corner and stays in its section', async ({
  page,
}) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-free-drag-${run}@example.com`);
  await createSite(page, 'Free elements', `e2e-free-drag-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.getByRole('tab', { name: ui('tabAdd') }).click();
  await page.getByRole('button', { name: ui('freeKindText'), exact: true }).click();
  const element = page.locator('[data-free-picked="true"]');
  await expect(element).toBeVisible();
  expect(await placeOf(element)).toEqual({ x: '58%', y: '70px', w: '320px' });

  const start = await boxOf(element);
  await drag(page, { x: start.x + 20, y: start.y + 10 }, { x: start.x + 80, y: start.y + 70 });
  const moved = await placeOf(element);
  expect(Number.parseFloat(moved.x)).toBeGreaterThan(58);
  expect(Number.parseFloat(moved.y)).toBeGreaterThan(70);

  const handle = await boxOf(page.locator('[data-resize]'));
  const center = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  await drag(page, center, { x: center.x - 80, y: center.y });
  expect(Number.parseFloat((await placeOf(element)).w)).toBeLessThan(320);
  await page.getByRole('button', { name: ui('undo') }).click();
  expect((await placeOf(element)).w).toBe('320px');

  const section = page.locator('section.mb-section').first();
  const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
  const now = await boxOf(element);
  await drag(
    page,
    { x: now.x + 20, y: now.y + 10 },
    { x: viewport.width - 5, y: viewport.height - 5 },
  );
  const [inner, outer] = await Promise.all([boxOf(element), boxOf(section)]);
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width + 1);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height + 1);
});

test('a button follows the mouse and moves exactly 4 px per arrow key', async ({ page }) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-free-button-${run}@example.com`);
  await createSite(page, 'Free buttons', `e2e-free-button-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.getByRole('tab', { name: ui('tabAdd') }).click();
  await page.getByRole('button', { name: ui('freeKindButton'), exact: true }).click();
  const element = page.locator('[data-free-picked="true"]');
  await expect(element).toBeVisible();
  expect((await placeOf(element)).y).toBe('70px');
  await settled(element);

  const start = await boxOf(element);
  await drag(page, { x: start.x + 20, y: start.y + 10 }, { x: start.x + 80, y: start.y + 50 });
  const dragged = await boxOf(element);
  expect(Math.abs(dragged.x - start.x - 60)).toBeLessThanOrEqual(1);
  expect(Math.abs(dragged.y - start.y - 40)).toBeLessThanOrEqual(1);

  const stored = async () => Number.parseFloat((await placeOf(element)).y);
  const placed = await stored();
  await element.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(stored).toBe(placed + 4);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect.poll(stored).toBe(placed - 4);
});

test('layers reorder overlapping elements and a rotated element keeps its box', async ({
  page,
}) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-free-layers-${run}@example.com`);
  await createSite(page, 'Free layers', `e2e-free-layers-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.getByRole('tab', { name: ui('tabAdd') }).click();
  const shape = page
    .locator('#left-panel')
    .getByRole('button', { name: ui('freeKindShape'), exact: true });
  await shape.click();
  await shape.click();
  const shapes = page.locator('[data-free-id]');
  await expect(shapes).toHaveCount(2);
  const layerOf = (index: number) =>
    shapes
      .nth(index)
      .evaluate((node) => Number(getComputedStyle(node.parentElement ?? node).zIndex));
  const order = async () => (await layerOf(1)) - (await layerOf(0));
  expect(await order()).toBeGreaterThan(0);

  await page.getByRole('button', { name: ui('freeBack'), exact: true }).click();
  await expect.poll(order).toBeLessThan(0);
  const element = page.locator('[data-free-picked="true"]');
  await element.focus();
  await page.keyboard.press('Control+BracketRight');
  await expect.poll(order).toBeGreaterThan(0);

  await settled(element);
  const flat = await boxOf(element);
  await page.getByLabel(ui('freeRotateDegrees'), { exact: true }).fill('30');
  await page.keyboard.press('Enter');
  await expect
    .poll(() =>
      element.locator('.mb-free-body').evaluate((node) => getComputedStyle(node).transform),
    )
    .not.toBe('none');
  const turned = await boxOf(element);
  expect(Math.abs(turned.x - flat.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(turned.width - flat.width)).toBeLessThanOrEqual(1);

  const handle = await boxOf(page.locator('[data-resize]'));
  expect(Math.abs(handle.x + handle.width / 2 - (turned.x + turned.width))).toBeLessThanOrEqual(3);
  expect(Math.abs(handle.y + handle.height / 2 - (turned.y + turned.height))).toBeLessThanOrEqual(
    3,
  );

  await drag(page, { x: turned.x + 30, y: turned.y + 30 }, { x: turned.x + 90, y: turned.y + 70 });
  const moved = await boxOf(element);
  expect(Math.abs(moved.x - turned.x - 60)).toBeLessThanOrEqual(1);
  expect(Math.abs(moved.y - turned.y - 40)).toBeLessThanOrEqual(1);
});
