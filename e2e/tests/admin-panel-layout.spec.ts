import { admin, createTranslator } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const adminText = createTranslator(admin);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const WIDTHS = [320, 390, 768, 1440] as const;

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function openPanel(page: Page, run: string) {
  await signIn(page, `e2e-panel-${run}@example.com`);
  await createSite(page, 'Panel layout', `e2e-panel-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  const siteId = new URL(page.url()).pathname.split('/').pop() ?? '';
  await page.goto(`http://localhost:5173/admin/${siteId}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return siteId;
}

test('the client panel fits every width and keeps its controls reachable', async ({ page }) => {
  const run = Date.now().toString(36);
  const siteId = await openPanel(page, run);
  const nav = page.getByRole('navigation', { name: adminText('en', 'adminTitle') });
  const home = nav.getByRole('link', { name: adminText('en', 'panelNavHome') });
  const theme = page.getByRole('button', { name: adminText('en', 'panelThemeToDark') });
  const back = page.getByRole('link', { name: adminText('en', 'adminBack') });

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
    for (const control of [home, theme, back]) {
      const box = await control.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
    const bar = await nav.boundingBox();
    if (width < 1024) {
      expect(Math.round((bar?.y ?? 0) + (bar?.height ?? 0))).toBe(800);
      expect(Math.round(bar?.width ?? 0)).toBe(width);
    } else {
      expect(Math.round(bar?.x ?? -1)).toBe(0);
      expect(bar?.height ?? 0).toBeGreaterThanOrEqual(800);
    }
  }

  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    page.getByRole('button', { name: adminText('en', 'panelThemeToLight') }),
  ).toBeVisible();

  await page.goto(`http://localhost:5173/admin/${siteId}/assinantes`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
  }
});
