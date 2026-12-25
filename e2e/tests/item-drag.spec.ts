import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  centerOf,
  expectInside,
  openEditor,
  placeOf,
  sidewaysScroll,
  TARGETS,
} from '../support/items.ts';
import { phoneEditingTests } from '../support/phone-editing.ts';
import { phoneShellTests } from '../support/phone-shell.ts';
import { ui } from '../support/studio.ts';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
test.describe.configure({ mode: 'serial' });

let page: Page;
let editorUrl = '';

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
  });
  page = await context.newPage();
  await openEditor(page, 'item-drag');
  editorUrl = page.url();
});

test.afterAll(async () => {
  await page.context().close();
});

const toolbar = (page: Page) => page.getByRole('toolbar', { name: /^Tools for item \d+$/ });
const button = (page: Page, name: string) =>
  toolbar(page).getByRole('button', { name, exact: true });
const undo = (page: Page) => page.getByRole('button', { name: ui('undo'), exact: true });
const live = (page: Page) => page.locator('p[aria-live="polite"]');

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

const takesTheClick = (item: Locator) =>
  item.evaluate((node) => {
    node.scrollIntoView({ block: 'center' });
    const box = node.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit !== null && node.contains(hit);
  });

test('a dragged item stays inside its section, Escape cancels a drag and the bar is reachable by keyboard', async () => {
  await test.step('stays inside its section at 1024 and 1280', async () => {
    for (const width of [1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const { name, selector } of TARGETS) {
        const item = page.locator(selector).first();

        const sweeps: [number, number][] = [
          [1500, -40],
          [-1500, 2500],
        ];
        for (const [dx, dy] of sweeps) {
          const middle = await centerOf(item);
          await drag(page, middle, { x: Math.max(4, middle.x + dx), y: middle.y + dy });
          await expect(undo(page), `${name} at ${String(width)} stored a place`).toBeEnabled({
            timeout: 5000,
          });
          await expectInside(item, `${name} at ${String(width)}`);
          expect(await sidewaysScroll(page), `${name} at ${String(width)}`).toBe(0);
          await undo(page).click();
          await expect.poll(() => placeOf(item)).toMatchObject({ moved: false });
        }
      }
    }
  });

  await test.step('Escape ends a drag in progress', async () => {
    const item = page.locator(TARGETS[0].selector).first();
    const middle = await centerOf(item);

    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + 60, middle.y + 30, { steps: 6 });
    await expect.poll(() => placeOf(item)).toMatchObject({ moved: true });
    await page.keyboard.press('Escape');
    await page.mouse.up();

    await expect.poll(() => placeOf(item)).toEqual({ moved: false, x: 0, y: 0, layer: 0 });
    await expect(live(page)).toContainText('Move cancelled');
    await expect(undo(page)).toBeDisabled();
  });

  await test.step('the bar buttons show a focus ring to the keyboard', async () => {
    const item = page.locator(TARGETS[0].selector).first();

    await item.locator('[data-field]').first().click();
    await expect(toolbar(page)).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(toolbar(page)).toBeVisible();
    await page.keyboard.press('Alt+F10');
    const focused = page.locator('[role="toolbar"] button:focus-visible');
    await expect(focused).toHaveCount(1);
    const outline = await focused.evaluate((node) => getComputedStyle(node).outlineStyle);
    expect(outline).not.toBe('none');
  });
});

test('an item dragged in the phone preview stays inside its section on the tablet and the desktop', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const device = (name: string) => page.locator('label').filter({ hasText: name }).first().click();

  for (const { name, selector } of TARGETS) {
    const item = page.locator(selector).first();
    await device(ui('devicePhone'));
    const middle = await centerOf(item);

    await drag(page, middle, { x: middle.x + 1500, y: middle.y + 4000 });
    await expect(item).toHaveAttribute('data-moved', '');
    await expectInside(item, `${name} on the phone`);
    for (const label of [ui('deviceTablet'), ui('deviceDesktop')]) {
      await device(label);
      await expectInside(item, `${name} on the ${label}`);
    }
    await undo(page).click();
  }
});
test('every movable item follows the mouse, the arrow keys and the layer buttons, and stays after a reload', async () => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const reached: Record<string, { x: number; y: number }> = {};

  for (const { name, selector } of TARGETS) {
    const item = page.locator(selector).first();
    const middle = await centerOf(item);

    await drag(page, middle, { x: middle.x + 50, y: middle.y + 28 });
    await expect(item, `${name} moved`).toHaveAttribute('data-moved', '');
    const dragged = await placeOf(item);
    expect(dragged.x, name).toBeGreaterThan(0);
    expect(dragged.y, name).toBeGreaterThan(0);
    await expect(toolbar(page), `${name} bar`).toBeVisible();
    await expect(live(page)).toContainText('horizontal');
    expect(await sidewaysScroll(page)).toBe(0);

    await item.locator('[data-field]').first().click();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Shift+ArrowDown');
    await expect
      .poll(() => placeOf(item), `${name} nudged`)
      .toEqual({
        moved: true,
        x: dragged.x - 3,
        y: dragged.y + 10,
        layer: 0,
      });
    await expect(live(page)).toContainText(`horizontal ${String(dragged.x - 3)} px`);
    reached[name] = { x: dragged.x - 3, y: dragged.y + 10 };

    await button(page, 'Bring to front').click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: 10 });
    expect(await takesTheClick(item), `${name} takes the click on top`).toBe(true);
    await button(page, 'Send to back').click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: -10 });
    await button(page, 'Bring forward').click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: -9 });
    await button(page, 'Send backward').click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: -10 });
    await undo(page).click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: -9 });
    await undo(page).click();
    await undo(page).click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: 10 });
    await undo(page).click();
    await expect.poll(() => placeOf(item)).toMatchObject({ layer: 0, ...reached[name] });
  }

  const [first] = TARGETS;
  const card = page.locator(first.selector).first();
  await card.locator('[data-field]').first().click();
  await button(page, 'Reset position').click();
  await expect.poll(() => placeOf(card)).toEqual({ moved: false, x: 0, y: 0, layer: 0 });
  await undo(page).click();
  await expect.poll(() => placeOf(card)).toMatchObject({ moved: true, ...reached[first.name] });

  await expect(page.getByText(ui('unsaved'), { exact: true })).toBeVisible();
  await expect(page.getByText(ui('saved'), { exact: true })).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByTestId('frame')).toBeVisible();
  for (const { name, selector } of TARGETS) {
    const item = page.locator(selector).first();
    await expect
      .poll(() => placeOf(item), `${name} after a reload`)
      .toMatchObject({
        moved: true,
        ...reached[name],
      });
  }
});

const reopenPhone = async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(editorUrl);
  await expect(page.getByTestId('frame')).toBeVisible();
};

test.describe('on a phone', () => {
  phoneEditingTests(() => page, reopenPhone);
  phoneShellTests(() => page, reopenPhone);
});
