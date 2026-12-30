import { createTranslator, studio, translateError } from '@marea/i18n';
import { siteMessagesOf } from '@marea/i18n/site';
import { expect, test, type Page } from '@playwright/test';
import { openEditor, setLanguage, STUDIO } from '../support/studio.ts';

const SITE_LANGUAGE = 'en';
const OWNER_LANGUAGE = 'es';

const studioText = createTranslator(studio);

const CHUNK_PATH = 'marea-site-messages/site-';
const SITE_CHUNK_LOCALE = new RegExp(`${CHUNK_PATH}([A-Za-z-]+?)(?:\\?|$)`);

const siteChunkLocale = (url: string) => SITE_CHUNK_LOCALE.exec(url)?.[1];

const siteChunkRoute = (locale: string) => new RegExp(`${CHUNK_PATH}${locale}(?:\\?|$)`);

async function openEditorOfOtherLanguage(page: Page, label: string) {
  const { siteId } = await openEditor(page, label);
  await setLanguage(page, OWNER_LANGUAGE);
  return `/editar/${siteId}`;
}

test('the editor asks only for the site texts of the site language and the owner language', async ({
  page,
}) => {
  const path = await openEditorOfOtherLanguage(page, 'chunks');
  const asked = new Set<string>();
  page.on('request', (request) => {
    const locale = siteChunkLocale(request.url());
    if (locale) asked.add(locale);
  });

  await page.goto(`${STUDIO}${path}`);

  const frame = page.getByTestId('frame');
  await expect(frame).toBeVisible();
  const badge = frame.locator('.mb-badge');
  await expect(badge).toHaveText(siteMessagesOf(SITE_LANGUAGE).blocks['pricing.mostPopular']);
  const shown = await frame.innerText();
  expect(
    Object.keys(siteMessagesOf(SITE_LANGUAGE).blocks).filter((key) => shown.includes(key)),
  ).toEqual([]);
  expect(asked).toEqual(new Set([SITE_LANGUAGE, OWNER_LANGUAGE]));
});

test('a site text chunk that never arrives reloads the editor once and then shows the error', async ({
  page,
}) => {
  const path = await openEditorOfOtherLanguage(page, 'chunkfail');
  await page.route(siteChunkRoute(SITE_LANGUAGE), (route) => route.abort());
  let documents = 0;
  page.on('request', (request) => {
    const sameDocument =
      request.isNavigationRequest() &&
      request.frame() === page.mainFrame() &&
      new URL(request.url()).pathname === path;
    if (sameDocument) documents += 1;
  });

  await page.goto(`${STUDIO}${path}`);

  await expect(
    page.getByRole('alert').filter({ hasText: translateError(OWNER_LANGUAGE, 'error.unexpected') }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: studioText(OWNER_LANGUAGE, 'mySites'), exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId('frame')).toHaveCount(0);
  expect(documents).toBe(2);
});
