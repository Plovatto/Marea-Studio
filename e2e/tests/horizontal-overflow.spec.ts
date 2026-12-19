import { createTranslator, templates } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const templateText = createTranslator(templates);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const LONG_WORD = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen';

async function expectNoHorizontalScroll(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBe(0);
}

async function expectUsableCanvas(page: Page) {
  const canvas = page.getByTestId('canvas');
  await expect
    .poll(() =>
      canvas.evaluate((element) => ({
        wide: element.getBoundingClientRect().width >= 400,
        sideways: element.scrollWidth - element.clientWidth,
      })),
    )
    .toEqual({ wide: true, sideways: 0 });
}

test('the site list and the editor never scroll sideways', async ({ page }) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-wide-${run}@example.com`);
  await createSite(page, LONG_WORD, `e2e-wide-${run}`);
  await expect(page.getByText(LONG_WORD, { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page, 375);
  await expectNoHorizontalScroll(page, 1280);

  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  await expectNoHorizontalScroll(page, 1280);

  await page.getByRole('separator', { name: ui('panelWidth') }).press('End');
  await page.getByRole('button', { name: templateText('en', 'heroName'), exact: true }).click();
  await page.getByRole('separator', { name: ui('inspectorWidth') }).press('End');
  await expectNoHorizontalScroll(page, 1024);
  await expectUsableCanvas(page);
  await expectNoHorizontalScroll(page, 1280);
  await expectUsableCanvas(page);

  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  await expectNoHorizontalScroll(page, 1024);
  await expectUsableCanvas(page);
});

test('the part position controls fit the settings panel at its default and narrowest width', async ({
  page,
}) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-place-${run}@example.com`);
  await createSite(page, LONG_WORD, `e2e-place-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByTestId('frame').getByRole('heading', { level: 1 }).click();
  const controls = page
    .getByRole('group')
    .filter({ has: page.getByLabel(ui('partPositionX'), { exact: true }) });
  const panel = page.locator('aside').filter({ has: controls });
  const sideways = () =>
    Promise.all(
      [controls, panel].map((box) =>
        box.evaluate((element) => element.scrollWidth - element.clientWidth),
      ),
    );

  await expect(controls).toBeVisible();
  await expect.poll(() => panel.evaluate((element) => element.clientWidth)).toBeLessThan(341);
  await expect.poll(sideways).toEqual([0, 0]);
  await page.getByRole('separator', { name: ui('inspectorWidth') }).press('Home');
  await expect.poll(sideways).toEqual([0, 0]);
});

test('the free element panel fits the settings panel at its default and narrowest width', async ({
  page,
}) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-free-${run}@example.com`);
  await createSite(page, LONG_WORD, `e2e-free-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('tab', { name: ui('tabAdd') }).click();
  const panel = page.locator('aside[data-inspector]');
  const sideways = () => panel.evaluate((element) => element.scrollWidth - element.clientWidth);

  const fits = async () => {
    await expect.poll(() => panel.evaluate((element) => element.clientWidth)).toBeLessThan(341);
    await expect.poll(sideways).toBe(0);
    await page.getByRole('separator', { name: ui('inspectorWidth') }).press('Home');
    await expect.poll(sideways).toBe(0);
    await page.getByRole('separator', { name: ui('inspectorWidth') }).dblclick();
  };

  for (const kind of ['freeKindText', 'freeKindImage'] as const) {
    await page.getByRole('button', { name: ui(kind), exact: true }).click();
    await expect(panel.getByLabel(ui('freeWidth'), { exact: true })).toBeVisible();
    await expect(panel.getByLabel(ui('freeRotateDegrees'), { exact: true })).toBeVisible();
    await fits();
    await panel.getByRole('tab', { name: ui('sectionTabAnimation') }).click();
    await expect(panel.getByRole('button', { name: ui('animReplay') })).toBeVisible();
    await fits();
  }
});
