import { createTranslator, studio, templates } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { loginCodeAfter, studioLogLength } from '../support/dev-log.ts';

const STUDIO = 'http://localhost:5173';
const SITES_PORT = 5174;

const studioText = createTranslator(studio);
const templateText = createTranslator(templates);
type Messages = (typeof studio)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}` ? never : K;
}[keyof Messages];
const ui = (key: PlainKey) => studioText('en', key);

const ORIGINAL_ACCENT = '#0E6E78';
const CHANGED_ACCENT = '#123456';

async function signIn(page: Page, email: string) {
  await page.goto(`${STUDIO}/entrar`);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/);
  await page.getByLabel(ui('emailLabel')).fill(email);
  const offset = await studioLogLength();
  await page.getByRole('button', { name: ui('sendCode') }).click();
  const code = await loginCodeAfter(offset);
  await page.getByLabel(ui('codeLabel')).fill(code);
  await page.getByRole('button', { name: ui('confirmCode'), exact: true }).click();
  await expect(page.getByRole('heading', { name: ui('mySites') })).toBeVisible();
}

test('create, edit, undo, publish and open the site', async ({ page }) => {
  const run = Date.now().toString(36);
  const slug = `e2e-${run}`;
  const title = `Waves ${run}`;

  await signIn(page, `e2e-${run}@example.com`);

  await page.getByLabel(ui('siteName')).fill(`E2E ${run}`);
  await page.getByLabel(ui('siteAddress')).fill(slug);
  await page.getByRole('button', { name: ui('createSite'), exact: true }).click();
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();

  await page.getByRole('button', { name: templateText('en', 'heroName'), exact: true }).click();
  const titleField = page.getByRole('textbox', { name: ui('fieldTitle'), exact: true });
  await titleField.fill(title);
  await titleField.blur();

  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  const accent = page
    .getByRole('textbox', { name: ui('colorAccent'), exact: true })
    .and(page.locator(':not([type="color"])'));
  await expect(accent).toHaveValue(ORIGINAL_ACCENT);
  await accent.fill(CHANGED_ACCENT);
  await accent.blur();
  await expect(accent).toHaveValue(CHANGED_ACCENT);

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(accent).toHaveValue(ORIGINAL_ACCENT);

  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();

  const address = `http://${slug}.localhost:${String(SITES_PORT)}/`;
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  const html = (await response?.text()) ?? '';
  expect(html).toContain(ORIGINAL_ACCENT);
  expect(html).not.toContain(CHANGED_ACCENT);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
});
