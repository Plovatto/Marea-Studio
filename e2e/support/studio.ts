import { createTranslator, studio } from '@marea/i18n';
import { expect, test, type Cookie, type Page } from '@playwright/test';
import { loginCodeAfter, studioLogLength } from './dev-log.ts';

export const STUDIO = 'http://localhost:5173';

const studioText = createTranslator(studio);
type Messages = (typeof studio)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}` ? never : K;
}[keyof Messages];
export const ui = (key: PlainKey) => studioText('en', key);

const sessions = new Map<string, Cookie[]>();

export async function signIn(page: Page, email: string) {
  const file = test.info().file;
  const saved = sessions.get(file);
  if (saved) {
    await page.context().addCookies(saved);
    await page.goto(STUDIO);
    await expect(page.getByRole('heading', { name: ui('mySites') })).toBeVisible();
    return;
  }
  await page.goto(`${STUDIO}/entrar`);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/);
  await page.getByLabel(ui('emailLabel')).fill(email);
  const offset = await studioLogLength();
  await page.getByRole('button', { name: ui('sendCode') }).click();
  const code = await loginCodeAfter(offset);
  await page.getByLabel(ui('codeLabel')).fill(code);
  await page.getByRole('button', { name: ui('confirmCode'), exact: true }).click();
  await expect(page.getByRole('heading', { name: ui('mySites') })).toBeVisible();
  sessions.set(file, await page.context().cookies());
}

const SITES_PORT = 5174;

export async function openEditor(page: Page, label: string, name = label) {
  const run = Date.now().toString(36);
  const slug = `e2e-${label}-${run}`;
  await signIn(page, `${slug}@example.com`);
  await createSite(page, name, slug);
  await editNewestSite(page);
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

export async function editNewestSite(page: Page) {
  await page
    .getByRole('link', { name: ui('editSite'), exact: true })
    .last()
    .click();
}

export async function createSite(page: Page, name: string, slug: string) {
  const edits = page.getByRole('link', { name: ui('editSite'), exact: true });
  const before = await edits.count();
  await page.getByLabel(ui('siteName')).fill(name);
  await page.getByLabel(ui('siteAddress')).fill(slug);
  await page.getByRole('button', { name: ui('createSite'), exact: true }).click();
  await expect(edits).toHaveCount(before + 1);
}
