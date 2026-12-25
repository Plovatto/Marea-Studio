import { apps, createTranslator, statistics, templates } from '@marea/i18n';
import { expect, test } from '@playwright/test';
import { checkStatisticsBeacon } from '../support/statistics-beacon.ts';
import { createSite, signIn, ui } from '../support/studio.ts';
import { checkTestimonialForm } from '../support/testimonial-form.ts';

const SITES_PORT = 5174;

const templateText = createTranslator(templates);
const appsText = createTranslator(apps);
const statisticsText = createTranslator(statistics);

const ORIGINAL_ACCENT = '#0E6E78';
const CHANGED_ACCENT = '#123456';

test('create, edit, undo, publish and open the site', async ({ page }) => {
  const run = Date.now().toString(36);
  const slug = `e2e-${run}`;
  const title = `Waves ${run}`;

  await signIn(page, `e2e-${run}@example.com`);

  await createSite(page, `E2E ${run}`, slug);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();

  await page.getByRole('button', { name: templateText('en', 'heroName'), exact: true }).click();
  const titleField = page.getByRole('textbox', { name: ui('fieldTitle'), exact: true });
  await titleField.fill(title);
  await titleField.blur();

  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  const accent = page.getByLabel(ui('colorChooseOther'), { exact: true });
  await expect(accent).toHaveValue(ORIGINAL_ACCENT.toLowerCase());
  await accent.fill(CHANGED_ACCENT);
  await expect(accent).toHaveValue(CHANGED_ACCENT);

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(accent).toHaveValue(ORIGINAL_ACCENT.toLowerCase());

  await page.getByRole('tab', { name: appsText('en', 'tabLabel'), exact: true }).click();
  await page
    .getByRole('button', {
      name: `${appsText('en', 'open')}: ${statisticsText('en', 'name')}`,
      exact: true,
    })
    .click();
  const countVisits = page.getByRole('switch', { name: appsText('en', 'enable'), exact: true });
  await countVisits.click();
  await expect(countVisits).toBeChecked();

  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();

  const address = `http://${slug}.localhost:${String(SITES_PORT)}/`;
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  const html = (await response?.text()) ?? '';
  expect(html).toContain(ORIGINAL_ACCENT);
  expect(html).not.toContain(CHANGED_ACCENT);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await checkStatisticsBeacon(page, address);

  await checkTestimonialForm(page);
});
