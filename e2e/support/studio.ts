import { createTranslator, studio } from '@marea/i18n';
import { expect, type Page } from '@playwright/test';
import { loginCodeAfter, studioLogLength } from './dev-log.ts';

export const STUDIO = 'http://localhost:5173';

const studioText = createTranslator(studio);
type Messages = (typeof studio)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}` ? never : K;
}[keyof Messages];
export const ui = (key: PlainKey) => studioText('en', key);

export async function signIn(page: Page, email: string) {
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

export async function createSite(page: Page, name: string, slug: string) {
  await page.getByLabel(ui('siteName')).fill(name);
  await page.getByLabel(ui('siteAddress')).fill(slug);
  await page.getByRole('button', { name: ui('createSite'), exact: true }).click();
}
