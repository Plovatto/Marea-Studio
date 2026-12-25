import { apps, booking, createTranslator, templates } from '@marea/i18n';
import { expect, test } from '@playwright/test';
import { createSite, publishSite, signIn, ui } from '../support/studio.ts';

const appsText = createTranslator(apps);
const bookingText = createTranslator(booking);
const templateText = createTranslator(templates);

test('the booking settings are filled in, undone, confirmed and published', async ({ page }) => {
  const run = Date.now().toString(36);
  const slug = `e2e-agenda-${run}`;

  await signIn(page, `e2e-agenda-${run}@example.com`);
  await createSite(page, `Agenda ${run}`, slug);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();

  await page.getByRole('tab', { name: appsText('en', 'tabLabel'), exact: true }).click();
  await page
    .getByRole('button', {
      name: `${appsText('en', 'open')}: ${bookingText('en', 'name')}`,
      exact: true,
    })
    .click();
  await page.getByRole('switch', { name: appsText('en', 'enable'), exact: true }).click();

  const serviceName = page.getByLabel(bookingText('en', 'serviceName'));
  await expect(serviceName).toHaveValue(bookingText('en', 'defaultService'));
  await expect(page.getByText(bookingText('en', 'unsaved'), { exact: true })).toBeVisible();
  await expect(page.getByRole('note')).toHaveText(bookingText('en', 'note'));

  await serviceName.fill('Haircut');
  await serviceName.blur();
  await expect(page.getByRole('group', { name: 'Haircut', exact: true })).toBeVisible();
  await expect(page.getByText(bookingText('en', 'saved'), { exact: true })).toBeVisible();

  await serviceName.fill('');
  await expect(
    page.getByText(bookingText('en', 'nameInvalid', { max: 60 }), { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('group', { name: 'Haircut', exact: true })).toBeVisible();

  await serviceName.fill('Haircut');
  await serviceName.blur();

  await page.getByLabel(bookingText('en', 'minutesLabel')).selectOption('30');
  await page.getByLabel(bookingText('en', 'closesLabel'), { exact: true }).selectOption('1020');
  await page.getByLabel(bookingText('en', 'stepLabel')).selectOption('15');
  await page.getByLabel(bookingText('en', 'zoneLabel'), { exact: true }).selectOption('Asia/Tokyo');
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: bookingText('en', 'confirmAuto') }) })
    .click();
  await page.getByRole('button', { name: bookingText('en', 'addService') }).click();
  await expect(page.getByLabel(bookingText('en', 'serviceName'))).toHaveCount(2);

  await page.getByLabel(bookingText('en', 'closesLabel'), { exact: true }).selectOption('540');
  await expect(page.getByText(bookingText('en', 'hoursInvalid'), { exact: true })).toBeVisible();
  await expect(page.getByLabel(bookingText('en', 'closesLabel'), { exact: true })).toHaveValue(
    '1020',
  );

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(page.getByLabel(bookingText('en', 'serviceName'))).toHaveCount(1);
  await expect(page.getByRole('radio', { name: bookingText('en', 'confirmAuto') })).toBeChecked();

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(
    page.getByRole('radio', { name: bookingText('en', 'confirmApproval') }),
  ).toBeChecked();
  await page.getByRole('button', { name: ui('redo'), exact: true }).click();
  await expect(page.getByRole('radio', { name: bookingText('en', 'confirmAuto') })).toBeChecked();

  await expect(page.getByText(bookingText('en', 'saved'), { exact: true })).toBeVisible();
  const address = await publishSite(page, slug);
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: templateText('en', 'bookingTitle') }),
  ).toBeVisible();
});
