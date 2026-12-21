import { assistant, createTranslator } from '@marea/i18n';
import { expect, test } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const assistantText = createTranslator(assistant);

const ANSWER = {
  calls: [
    {
      name: 'create_custom_style',
      args: { kind: 'buttons', style: { name: 'Pink neon', fill: '#c2185b', radius: 999 } },
    },
  ],
  reply: null,
  limited: false,
  usage: { used: 1, quota: 30 },
};

test('an own button style is created with AI, picked, removed and brought back', async ({
  page,
}) => {
  const run = Date.now().toString(36);
  const asked: unknown[] = [];
  await page.route('**/editar/*/assistente', async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({ json: ANSWER });
  });

  await signIn(page, `e2e-own-style-${run}@example.com`);
  await createSite(page, 'Own styles', `e2e-own-style-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  await page.getByRole('button', { name: ui('groupButtons'), exact: true }).click();
  await page.getByRole('button', { name: assistantText('en', 'createWithAi') }).click();
  await page.getByLabel(assistantText('en', 'createButtonTitle')).fill('A round pink button');
  await page.getByRole('button', { name: assistantText('en', 'create'), exact: true }).click();

  const own = page.getByRole('radio', { name: /^Pink neon/ });
  const site = page.getByTestId('canvas').locator('.mb-site').first();
  await expect(own).toBeChecked();
  await expect(site).toHaveAttribute('data-custom-button', 'parado');
  expect(asked).toEqual([expect.objectContaining({ style: 'buttons' })]);

  const solid = page.locator('label:has(input[type="radio"][value="solido"])');
  await solid.click();
  await expect(site).not.toHaveAttribute('data-custom-button');
  await page.locator('label').filter({ has: own }).click();
  await expect(site).toHaveAttribute('data-custom-button', 'parado');

  const removeName = assistantText('en', 'removeOwn', { name: 'Pink neon' });
  await page.getByRole('button', { name: removeName }).click();
  await expect(own).toHaveCount(0);
  await expect(site).not.toHaveAttribute('data-custom-button');

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(own).toBeChecked();
});
