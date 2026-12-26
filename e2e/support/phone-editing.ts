import { expect, test, type Locator, type Page } from '@playwright/test';
import { bar, dialog, more, overflow, p, pd, smallTargets, tool, viewOf } from './phone-shell.ts';
import { STUDIO, ui } from './studio.ts';
import { finger, line, type Point } from './touch.ts';

const HINTS_KEY = 'marea.editor.phoneHints';
const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
  { width: 768, height: 1024 },
] as const;

const free = (page: Page) => page.locator('[data-free-id]').first();
const handle = (page: Page) => page.locator('[data-move-handle]');
const moveBar = (page: Page) => page.locator('[data-move-bar]');
const moveButton = (page: Page) => page.locator('[data-action="move"]');
const undo = (page: Page) => page.getByRole('button', { name: ui('undo'), exact: true });
const redo = (page: Page) => page.getByRole('button', { name: ui('redo'), exact: true });
const canvas = (page: Page) => page.getByTestId('canvas');

async function centerOf(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not drawn');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

const rawSpot = (page: Page) =>
  page.evaluate(() => {
    const frame = document.querySelector('[data-testid="frame"]')?.getBoundingClientRect();
    const box = document.querySelector('[data-free-id]')?.getBoundingClientRect();
    if (!frame || !box) return null;
    return { x: Math.round(box.left - frame.left), y: Math.round(box.top - frame.top) };
  });

async function spotOf(page: Page) {
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await rawSpot(page));
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
  return rawSpot(page);
}
async function addFreeElement(page: Page) {
  await tool(ui('tabAdd'))(page).click();
  await viewOf(page, ui('tabAdd'), p('addElements'));
  await dialog(page, ui('tabAdd')).getByTitle(ui('freeAddHint')).first().click();
  await expect(free(page)).toBeVisible();
  await expect(moveButton(page)).toBeVisible();
}

async function removeFreeElements(page: Page) {
  while ((await page.locator('[data-free-id]').count()) > 0) {
    await free(page).click({ position: { x: 4, y: 4 } });
    await page.locator('[data-action="remove"]').click();
  }
}

async function reopenWithFree(page: Page, reopen: () => Promise<void>) {
  await reopen();
  await page.setViewportSize(SIZES[0]);
  await removeFreeElements(page);
  await addFreeElement(page);
  return { start: await spotOf(page), at: await centerOf(free(page)) };
}

const fits = async (page: Page, scope: string) => {
  await expect.poll(() => overflow(page)).toMatchObject({ page: 0, canvas: 0 });
  expect(await smallTargets(page, scope)).toEqual([]);
};

export function phoneEditingTests(shared: () => Page, reopen: () => Promise<void>) {
  let page!: Page;

  test.beforeAll(() => {
    page = shared();
  });

  test('the hints show three steps once, leave the page and the bar usable and come back from Help', async () => {
    await page.setViewportSize(SIZES[0]);
    await page.evaluate((key) => {
      window.localStorage.removeItem(key);
    }, HINTS_KEY);
    await reopen();
    const hints = page.getByRole('region', { name: p('hintsTitle'), exact: true });
    await expect(hints).toBeVisible();
    await expect(hints.getByRole('heading', { name: p('hint1Title') })).toBeVisible();
    const room = await canvas(page).boundingBox();
    expect(room?.height ?? 0).toBeGreaterThan(844 * 0.4);
    await expect(bar(page)).toBeVisible();
    await fits(page, '[data-hints]');
    await hints.getByRole('button', { name: p('hintNext') }).click();
    await expect(hints.getByRole('heading', { name: p('hint2Title') })).toBeVisible();
    await hints.getByRole('button', { name: p('hintNext') }).click();
    await expect(hints.getByRole('heading', { name: p('hint3Title') })).toBeVisible();
    await hints.getByRole('button', { name: p('hintDone') }).click();
    await expect(hints).toBeHidden();
    await reopen();
    await expect(hints).toBeHidden();
    await more(page).click();
    await dialog(page, p('menu'))
      .getByRole('button', { name: p('help'), exact: true })
      .click();
    await expect(hints).toBeVisible();
    await hints.getByRole('button', { name: p('close'), exact: true }).click();
    await expect(hints).toBeHidden();
  });

  for (const size of SIZES) {
    test(`the actions of a picked text and its text sheet fit ${String(size.width)}x${String(size.height)}`, async () => {
      await reopen();
      await page.setViewportSize(size);
      const title = page.getByTestId('frame').getByRole('heading', { level: 1 }).first();
      await title.click();
      const group = page.getByRole('group', { name: /^Actions for / });
      await expect(group).toBeVisible();
      await fits(page, '[data-action]');
      await expect(page.getByRole('toolbar')).toHaveCount(0);

      await group.getByRole('button', { name: ui('partEdit'), exact: true }).click();
      const sheet = page.locator('[data-text-sheet]');
      await expect(sheet).toBeVisible();
      const field = sheet.getByRole('textbox');
      await expect(field).toBeFocused();
      await fits(page, '[data-text-sheet]');
      const above = await sheet.boundingBox();
      const heading = await title.boundingBox();
      expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual(size.height + 1);
      expect((heading?.y ?? 0) + (heading?.height ?? 0)).toBeLessThanOrEqual((above?.y ?? 0) + 1);
      const before = await title.textContent();
      await field.press('End');
      await field.pressSequentially(' x');
      await expect(title).toHaveText(`${before ?? ''} x`);
      await sheet.getByRole('button', { name: p('cancel'), exact: true }).click();
      await expect(sheet).toBeHidden();
      await expect(title).toHaveText(before ?? '');
    });
  }

  test('a move by the 44 px handle can be cancelled exactly or kept as a single undo step', async () => {
    await reopen();
    await page.setViewportSize(SIZES[0]);
    await removeFreeElements(page);
    await addFreeElement(page);
    const start = await spotOf(page);
    expect(start).not.toBeNull();

    await moveButton(page).click();
    await expect(moveBar(page)).toBeVisible();
    await expect(bar(page)).toBeHidden();
    await expect(undo(page)).toBeDisabled();
    await fits(page, '[data-move-bar]');
    const grip = handle(page);
    await expect(grip).toBeVisible();
    const size = await grip.boundingBox();
    expect(size?.width).toBeGreaterThanOrEqual(43.5);
    expect(size?.height).toBeGreaterThanOrEqual(43.5);
    expect(await free(page).evaluate((node) => getComputedStyle(node).touchAction)).toBe('none');
    const canvasBefore = await canvas(page).evaluate((node) => node.scrollTop);
    const from = await centerOf(grip);
    await finger(page, line(from, { x: from.x - 30, y: from.y + 20 }));
    const dragged = await spotOf(page);
    expect(dragged?.x ?? 0).toBeLessThan(start?.x ?? 0);
    expect(dragged?.y ?? 0).toBeGreaterThan(start?.y ?? 0);
    expect(await canvas(page).evaluate((node) => node.scrollTop)).toBe(canvasBefore);

    await moveBar(page)
      .getByRole('button', { name: p('nudgeRight') })
      .click();
    await moveBar(page)
      .getByRole('button', { name: p('nudgeDown') })
      .click();
    const nudged = await spotOf(page);
    expect(nudged).toEqual({ x: (dragged?.x ?? 0) + 1, y: (dragged?.y ?? 0) + 1 });

    await moveBar(page)
      .getByRole('button', { name: p('moveCancel'), exact: true })
      .click();
    await expect(moveBar(page)).toBeHidden();
    await expect(bar(page)).toBeVisible();
    expect(await spotOf(page)).toEqual(start);
    await undo(page).click();
    await expect(page.locator('[data-free-id]')).toHaveCount(0);
    await redo(page).click();
    await expect(free(page)).toBeVisible();
    expect(await spotOf(page)).toEqual(start);

    await free(page).click({ position: { x: 4, y: 4 } });
    await moveButton(page).click();
    const again = await centerOf(handle(page));
    await finger(page, line(again, { x: again.x - 20, y: again.y + 50 }));
    await moveBar(page)
      .getByRole('button', { name: p('nudgeDown') })
      .click();
    const moved = await spotOf(page);
    expect(moved).not.toEqual(start);
    await moveBar(page)
      .getByRole('button', { name: p('moveDone'), exact: true })
      .click();
    expect(await spotOf(page)).toEqual(moved);
    await expect(undo(page)).toBeEnabled();
    await undo(page).click();
    await expect(free(page)).toBeVisible();
    expect(await spotOf(page)).toEqual(start);
    await redo(page).click();
    expect(await spotOf(page)).toEqual(moved);
  });

  test('a long press starts the move mode and the page edge scrolls while the handle is held there', async () => {
    await reopen();
    await page.setViewportSize(SIZES[0]);
    await removeFreeElements(page);
    await addFreeElement(page);
    await expect(moveButton(page)).toBeVisible();
    const at = await centerOf(free(page));
    await finger(page, [at], 700);
    await expect(moveBar(page)).toBeVisible();
    await expect(page.locator('[data-free-id]')).toHaveCount(1);

    const start = await spotOf(page);
    const scroller = await canvas(page).boundingBox();
    const grip = await centerOf(handle(page));
    const edge = { x: grip.x, y: (scroller?.y ?? 0) + (scroller?.height ?? 0) - 12 };
    const before = await canvas(page).evaluate((node) => node.scrollTop);
    await finger(page, line(grip, edge), 0, 900);
    const scrolled = (await canvas(page).evaluate((node) => node.scrollTop)) - before;
    expect(scrolled).toBeGreaterThan(40);
    const end = await spotOf(page);
    expect((end?.y ?? 0) - (start?.y ?? 0)).toBeGreaterThan(0);
    await moveBar(page)
      .getByRole('button', { name: p('moveCancel'), exact: true })
      .click();
    expect(await spotOf(page)).toEqual(start);
    await removeFreeElements(page);
  });

  test('a finger on a free element scrolls the page and does not drag it outside the move mode', async () => {
    const { start, at } = await reopenWithFree(page, reopen);
    expect(await free(page).evaluate((node) => getComputedStyle(node).touchAction)).toBe('auto');
    const before = await canvas(page).evaluate((node) => node.scrollTop);
    await finger(page, line(at, { x: at.x, y: at.y - 200 }, 20), 0, 100, 16);
    await expect(moveBar(page)).toBeHidden();
    expect(await spotOf(page)).toEqual(start);
    expect(await canvas(page).evaluate((node) => node.scrollTop)).toBeGreaterThan(before);
    await removeFreeElements(page);
  });

  for (const kind of ['text', 'card'] as const) {
    test(`a long press then a drag in the same touch moves a ${kind}`, async () => {
      await reopen();
      await page.setViewportSize(SIZES[0]);
      await removeFreeElements(page);
      const frame = page.getByTestId('frame');
      const target =
        kind === 'text'
          ? frame.getByRole('heading', { level: 1 }).first()
          : frame.locator('.mb-grid > li').first();
      await target.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          target.evaluate(
            (node) =>
              node
                .getAnimations()
                .filter((run) => run.effect?.getComputedTiming().iterations !== Infinity).length,
          ),
        )
        .toBe(0);
      const place = async () => {
        const inner = await target.boundingBox();
        const outer = await frame.boundingBox();
        return { x: (inner?.x ?? 0) - (outer?.x ?? 0), y: (inner?.y ?? 0) - (outer?.y ?? 0) };
      };
      const before = await place();
      const at = await centerOf(target);
      await finger(page, line(at, { x: at.x - 20, y: at.y + 30 }), 700, 100);
      await expect(moveBar(page)).toBeVisible();
      const after = await place();
      expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeGreaterThan(8);
      await moveBar(page)
        .getByRole('button', { name: p('moveDone'), exact: true })
        .click();
      await expect(undo(page)).toBeEnabled();
      await undo(page).click();
      await expect
        .poll(async () => {
          const now = await place();
          return Math.abs(now.x - before.x) + Math.abs(now.y - before.y);
        })
        .toBeLessThanOrEqual(1);
    });
  }

  test('a long press with a little finger jitter then a drag moves a free element', async () => {
    const { start, at } = await reopenWithFree(page, reopen);
    await finger(
      page,
      [at, { x: at.x + 1, y: at.y + 2 }, { x: at.x - 30, y: at.y + 20 }],
      0,
      100,
      700,
    );
    await expect(moveBar(page)).toBeVisible();
    const after = await spotOf(page);
    expect(
      Math.abs((after?.x ?? 0) - (start?.x ?? 0)) + Math.abs((after?.y ?? 0) - (start?.y ?? 0)),
    ).toBeGreaterThan(8);
    await moveBar(page)
      .getByRole('button', { name: p('moveCancel'), exact: true })
      .click();
    await removeFreeElements(page);
  });

  test('the move mode and the hints fit in German at 320 px', async () => {
    const send = (locale: string) =>
      page.request.post(`${STUDIO}/idioma`, {
        form: { locale },
        headers: { origin: STUDIO },
      });
    expect((await send('de')).ok()).toBe(true);
    try {
      await page.evaluate((key) => {
        window.localStorage.removeItem(key);
      }, HINTS_KEY);
      await reopen();
      await page.setViewportSize({ width: 320, height: 640 });
      const hints = page.getByRole('region', { name: pd('hintsTitle'), exact: true });
      await expect(hints).toBeVisible();
      await fits(page, '[data-hints]');
      await hints.getByRole('button', { name: pd('close'), exact: true }).click();
      await removeFreeElements(page);
      await page.getByTestId('frame').getByRole('heading', { level: 1 }).first().click();
      const move = page.locator('[data-action^="move"]').first();
      await expect(move).toBeVisible();
      await fits(page, '[data-action]');
      await move.click();
      await expect(moveBar(page)).toBeVisible();
      await fits(page, '[data-move-bar]');
      await moveBar(page)
        .getByRole('button', { name: pd('moveCancel'), exact: true })
        .click();
      await expect(moveBar(page)).toBeHidden();
    } finally {
      expect((await send('en')).ok()).toBe(true);
      await reopen();
    }
  });
}
