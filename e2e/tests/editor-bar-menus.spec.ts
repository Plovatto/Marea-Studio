import { chrome, createTranslator } from '@marea/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openEditor } from '../support/studio.ts';

const tChrome = createTranslator(chrome);

const WIDTHS = [1024, 1280, 1366, 1440];

async function expectInside(page: Page, panel: Locator, label: string, width: number) {
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  const size = page.viewportSize();
  expect(box, `${label} at ${String(width)}`).not.toBeNull();
  if (!box || !size) return;
  expect(box.x, `${label} left at ${String(width)}`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} right at ${String(width)}`).toBeLessThanOrEqual(size.width);
  expect(box.y, `${label} top at ${String(width)}`).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, `${label} bottom at ${String(width)}`).toBeLessThanOrEqual(
    size.height,
  );
}

test('the bar menus open fully inside the window at every desktop width', async ({ page }) => {
  await openEditor(page, 'barmenus');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const search = page.getByRole('searchbox', { name: tChrome('en', 'searchLabel') });
    await search.fill('ap');
    await expectInside(
      page,
      page.getByRole('group', { name: tChrome('en', 'searchResults') }),
      'search results',
      width,
    );
    await search.fill('');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: tChrome('en', 'versions') }).click();
    await expectInside(
      page,
      page.getByRole('group', { name: tChrome('en', 'versionsTitle') }),
      'versions',
      width,
    );
    await page.keyboard.press('Escape');

    const more = page.getByRole('button', { name: tChrome('en', 'moreMenu') });
    await more.click();
    await expectInside(
      page,
      page.locator(`#${(await more.getAttribute('aria-controls')) ?? ''}`),
      'more menu',
      width,
    );
    await page.keyboard.press('Escape');
    await expect(more).toBeFocused();
  }
});
