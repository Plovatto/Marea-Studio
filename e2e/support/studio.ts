import { createTranslator, studio, type Locale } from '@marea/i18n';
import { expect, type Page } from '@playwright/test';
import { loginCodeAfter, studioLogLength } from './dev-log.ts';

export const STUDIO = 'http://localhost:5173';

const studioText = createTranslator(studio);
type Messages = (typeof studio)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}` ? never : K;
}[keyof Messages];
export const uiIn = (lang: Locale) => (key: PlainKey) => studioText(lang, key);
export const ui = uiIn('en');

export async function signIn(page: Page, email: string, lang: Locale = 'en') {
  const text = uiIn(lang);
  await page.goto(`${STUDIO}/entrar`);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/);
  await page.getByLabel(text('emailLabel')).fill(email);
  const offset = await studioLogLength();
  await page.getByRole('button', { name: text('sendCode') }).click();
  const code = await loginCodeAfter(offset);
  await page.getByLabel(text('codeLabel')).fill(code);
  await page.getByRole('button', { name: text('confirmCode'), exact: true }).click();
  await expect(page.getByRole('heading', { name: text('mySites') })).toBeVisible();
}

export async function createSite(page: Page, name: string, slug: string, lang: Locale = 'en') {
  const text = uiIn(lang);
  await page.getByLabel(text('siteName')).fill(name);
  await page.getByLabel(text('siteAddress')).fill(slug);
  await page.getByRole('button', { name: text('createSite'), exact: true }).click();
}
