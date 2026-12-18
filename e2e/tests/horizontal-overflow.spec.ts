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
