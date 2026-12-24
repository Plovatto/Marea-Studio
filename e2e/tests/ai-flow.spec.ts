import { assistant, createTranslator, studio } from '@marea/i18n';
import { expect, test } from '@playwright/test';
import { fakeAssistant, PINK_BUTTON_CALL } from '../support/assistant.ts';
import { readSitesLog } from '../support/dev-log.ts';
import { createSite, signIn, ui } from '../support/studio.ts';

const SITES_PORT = 5174;
const ACCENT = '#7B1FA2';

const assistantText = createTranslator(assistant);
const studioText = createTranslator(studio);

const CALLS = [
  { name: 'set_theme', args: { accent: ACCENT } },
  { name: 'add_section', args: { type: 'faq' } },
  PINK_BUTTON_CALL,
];

test('start, assistant and own style catalog end in a published page', async ({ page }) => {
  const run = Date.now().toString(36);
  const slug = `e2e-ai-${run}`;
  const started: unknown[] = [];
  await page.route('**/editar/*/comecar/criar', async (route) => {
    started.push(route.request().postDataJSON());
    const siteId = new URL(route.request().url()).pathname.split('/')[2];
    await route.fulfill(
      started.length === 1
        ? { status: 503, json: { error: 'ai.exhausted' } }
        : { json: { siteId } },
    );
  });
  await fakeAssistant(page, CALLS);

  await signIn(page, `e2e-ai-flow-${run}@example.com`);
  await createSite(page, 'AI flow', slug);
  await page.getByRole('link', { name: studioText('en', 'startLink'), exact: true }).click();
  await page.waitForLoadState('networkidle');
  await page
    .getByLabel(studioText('en', 'startLabel'))
    .fill('A neighbourhood bakery with fresh bread');
  const submit = page.getByRole('button', { name: studioText('en', 'startSubmit'), exact: true });
  await submit.click();
  await expect(page.getByRole('alert')).toHaveAttribute('data-error', 'ai.exhausted');
  await expect(page.getByRole('link', { name: ui('aiKeyQuotaEnded') })).toBeVisible();
  await submit.click();

  const sections = page.getByTestId('canvas').locator('.mb-site section');
  const site = page.getByTestId('canvas').locator('.mb-site').first();
  await expect(site).toBeVisible();
  expect(started).toHaveLength(2);
  const before = await sections.count();

  await page.getByRole('tab', { name: assistantText('en', 'tabLabel') }).click();
  const message = page.getByLabel(assistantText('en', 'messageLabel'));
  const send = page.getByRole('button', { name: assistantText('en', 'send'), exact: true });
  const steps = page.getByRole('list', { name: assistantText('en', 'stepsLabel') });
  const undoAll = page.getByRole('button', { name: assistantText('en', 'undoAll'), exact: true });
  await message.fill('Add questions and a pink button');
  await send.click();
  await expect(steps.getByRole('listitem')).toHaveCount(CALLS.length);
  await expect(sections).toHaveCount(before + 1);
  await undoAll.click();
  await expect(sections).toHaveCount(before);
  await expect(site).not.toHaveAttribute('data-custom-button');

  await message.fill('Add questions and a pink button');
  await send.click();
  await expect(sections).toHaveCount(before + 1);
  await expect(site).toHaveAttribute('data-custom-button', 'parado');

  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  await page.getByRole('button', { name: ui('groupButtons') }).click();
  await expect(page.getByRole('radio', { name: /^Pink neon/ })).toBeChecked();

  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();

  const response = await page.goto(`http://${slug}.localhost:${String(SITES_PORT)}/`);
  expect(response?.status()).toBe(200);
  expect(await response?.text()).toContain(ACCENT);
  await expect(page.locator('.mb-site')).toHaveAttribute('data-custom-button', 'parado');
  expect(await readSitesLog()).not.toMatch(
    /new dependencies optimized|optimized dependencies changed/,
  );
});
