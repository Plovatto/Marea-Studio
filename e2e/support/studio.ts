import { randomInt } from 'node:crypto';
import { createTranslator, studio } from '@marea/i18n';
import { expect, type Page } from '@playwright/test';
import { loginCodeAfter, studioLogLength } from './dev-log.ts';

export const STUDIO = 'http://localhost:5173';

const studioText = createTranslator(studio);
type Messages = (typeof studio)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}`
    ? never
    : Messages[K] extends string
      ? K
      : never;
}[keyof Messages];
export const ui = (key: PlainKey) => studioText('en', key);

const SIGN_IN_ROUTE = `${STUDIO}/entrar**`;

const freshAddress = () => `10.${[1, 2, 3].map(() => String(randomInt(1, 255))).join('.')}`;

export async function signIn(page: Page, email: string) {
  const address = freshAddress();
  await page.route(SIGN_IN_ROUTE, (route) =>
    route.continue({ headers: { ...route.request().headers(), 'cf-connecting-ip': address } }),
  );
  await page.goto(`${STUDIO}/entrar`);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/);
  await page.getByLabel(ui('emailLabel')).fill(email);
  const offset = await studioLogLength();
  await page.getByRole('button', { name: ui('sendCode') }).click();
  const code = await loginCodeAfter(offset);
  await page.getByLabel(ui('codeLabel')).fill(code);
  await page.getByRole('button', { name: ui('confirmCode'), exact: true }).click();
  await expect(page.getByRole('heading', { name: ui('mySites') })).toBeVisible();
  await page.unroute(SIGN_IN_ROUTE);
}

const SITES_PORT = 5174;

export async function openEditor(page: Page, label: string, name = label) {
  const run = Date.now().toString(36);
  const slug = `e2e-${label}-${run}`;
  await signIn(page, `${slug}@example.com`);
  await createSite(page, name, slug);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  const siteId = /\/editar\/([^/?#]+)/.exec(page.url())?.[1] ?? '';
  expect(siteId).not.toBe('');
  return { siteId, slug };
}

export async function publishSite(page: Page, slug: string) {
  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();
  return `http://${slug}.localhost:${String(SITES_PORT)}/`;
}

export async function createSite(page: Page, name: string, slug: string) {
  const edits = page.getByRole('link', { name: ui('editSite'), exact: true });
  const before = await edits.count();
  await page.getByLabel(ui('siteName')).fill(name);
  await page.getByLabel(ui('siteAddress')).fill(slug);
  await page.getByRole('button', { name: ui('createSite'), exact: true }).click();
  await expect(edits).toHaveCount(before + 1);
}

export const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export async function openClientPanel(page: Page, run: string) {
  await signIn(page, `e2e-panel-${run}@example.com`);
  await createSite(page, 'Panel layout', `e2e-panel-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  const siteId = new URL(page.url()).pathname.split('/').pop() ?? '';
  await page.goto(`${STUDIO}/admin/${siteId}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return siteId;
}

export async function setLanguage(page: Page, locale: string) {
  const saved = await page.request.post(`${STUDIO}/idioma`, {
    form: { locale },
    headers: { origin: STUDIO },
  });
  expect(saved.ok()).toBe(true);
}
