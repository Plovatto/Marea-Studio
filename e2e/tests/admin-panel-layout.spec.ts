import { admin, createTranslator } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { seedPanel } from '../support/panel-seed.ts';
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

const PAGES = [
  '',
  '/assinantes',
  '/cobrancas',
  '/ajustes',
  '/mensagens',
  '/lista',
  '/estatisticas',
] as const;
const FOCUSABLE = 'main a, main button, main input:not([type="hidden"]), main select, main summary';
const LIGHT_INK = 'rgb(13, 31, 36)';

async function expectFocusClear(page: Page, width: number) {
  const header = page.locator('header').first();
  const nav = page.getByRole('navigation').first();
  const controls = page.locator(FOCUSABLE);
  const total = await controls.count();
  for (let index = 0; index < total; index += 1) {
    const control = controls.nth(index);
    await control.focus();
    const [box, top, bar] = await Promise.all([
      control.boundingBox(),
      header.boundingBox(),
      nav.boundingBox(),
    ]);
    expect(box?.y ?? 0).toBeGreaterThanOrEqual((top?.y ?? 0) + (top?.height ?? 0) - 1);
    if (width < 1024)
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual((bar?.y ?? 0) + 1);
  }
}

for (const lang of ['en', 'de'] as const) {
  test.describe(`populated client panel in ${lang}`, () => {
    test('every page fits, focus stays clear of the bars and the logo follows the app theme', async ({
      page,
    }) => {
      const run = `${lang}${Date.now().toString(36)}`;
      const siteId = await openPanel(page, run);
      seedPanel(siteId);
      const saved = await page.request.post('http://localhost:5173/idioma', {
        form: { locale: lang },
        headers: { origin: 'http://localhost:5173' },
      });
      expect(saved.ok()).toBe(true);

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        for (const path of PAGES) {
          await page.goto(`http://localhost:5173/admin/${siteId}${path}`);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expect.poll(() => sideways(page)).toBe(0);
          const links = page.getByRole('navigation').first().getByRole('link');
          await expect(links).toHaveCount(7);
          await expect(links.first()).toHaveText(adminText(lang, 'panelNavHome'));
          for (const link of await links.all()) {
            const box = await link.boundingBox();
            expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
          }
          await expectFocusClear(page, width);
        }
      }

      await page.emulateMedia({ colorScheme: 'dark' });
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(`http://localhost:5173/admin/${siteId}`);
      await page
        .getByRole('button', {
          name: adminText(lang, 'panelThemeToLight'),
        })
        .click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      const ring = page.locator('header svg circle[stroke-width="4.5"]').first();
      await expect(ring).toHaveCSS('stroke', LIGHT_INK);
    });
  });
}
