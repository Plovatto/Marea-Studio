import { apps, booking, createTranslator, type Locale } from '@marea/i18n';
import { bookingSend } from '@marea/i18n/site';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubAgenda } from '../support/booking-agenda.ts';
import { createSite, publishSite, sideways, signIn, ui } from '../support/studio.ts';
import { expectTargetsBigEnough, openVisitorForm } from '../support/visitor-form.ts';

const LANG: Locale = 'en';
const MINUTES = 60;
const WIDTHS = [320, 390, 768, 1440];

const appsText = createTranslator(apps);
const bookingText = createTranslator(booking);
const sendText = createTranslator(bookingSend);

async function enableAndConfirm(page: Page) {
  await page.getByRole('tab', { name: appsText(LANG, 'tabLabel'), exact: true }).click();
  await page
    .getByRole('button', {
      name: `${appsText(LANG, 'open')}: ${bookingText(LANG, 'name')}`,
      exact: true,
    })
    .click();
  await page.getByRole('switch', { name: appsText(LANG, 'enable'), exact: true }).click();
  await page.getByRole('button', { name: bookingText(LANG, 'confirmSettings') }).click();
  await expect(page.getByText(bookingText(LANG, 'saved'), { exact: true })).toBeVisible();
}

async function chooseDay(form: Locator) {
  await form.getByLabel(sendText(LANG, 'dayLabel'), { exact: true }).selectOption({ index: 2 });
  await expect(form.getByRole('radio').first()).toBeVisible();
}

async function submitWhenChecked(form: Locator, done: Locator) {
  const submit = form.locator('button[type="submit"]');
  await expect(async () => {
    await submit.click({ timeout: 2000 });
    await expect(done).toBeVisible({ timeout: 2000 });
  }).toPass();
}

test('a visitor books a time on the published page and meets a time that was just taken', async ({
  page,
}) => {
  const run = Date.now().toString(36);
  const slug = `e2e-booking-${run}`;

  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, `e2e-booking-${run}@example.com`);
  await createSite(page, `Booking ${run}`, slug);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  await enableAndConfirm(page);
  const address = await publishSite(page, slug);

  const agenda = await stubAgenda(page, MINUTES);
  const form = await openVisitorForm(page, address);

  await chooseDay(form);
  const radios = form.getByRole('radio');
  const before = await radios.count();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
    await expectTargetsBigEnough(radios);
  }

  await radios.first().focus();
  await page.keyboard.press('Space');
  await expect(radios.first()).toBeChecked();
  await form.getByLabel(sendText(LANG, 'nameLabel')).fill('Ana Núñez');
  await form.getByLabel(sendText(LANG, 'phoneLabel'), { exact: true }).fill('(11) 91234-5678');
  await expect.poll(() => agenda.frames()).toBeGreaterThan(0);

  const sent = page.getByText(sendText(LANG, 'pendingTitle'), { exact: true });
  await submitWhenChecked(form, sent);

  await expect(page.locator(':focus')).toContainText(sendText(LANG, 'pendingTitle'));
  expect(agenda.posted).toHaveLength(1);
  expect(agenda.posted[0]).toMatchObject({
    name: 'Ana Núñez',
    phone: '+5511912345678',
    phoneCountry: 'BR',
  });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
  }

  await page.getByRole('button', { name: sendText(LANG, 'another') }).click();
  await expect(form.getByLabel(sendText(LANG, 'dayLabel'), { exact: true })).toBeFocused();
  await chooseDay(form);
  await expect(radios).toHaveCount(before - MINUTES / 30);

  await radios.first().check();
  const chosen = Number(await radios.first().inputValue());
  agenda.takeBehindBack(chosen);
  await form.getByLabel(sendText(LANG, 'nameLabel')).fill('Bruno Reis');
  await form.getByLabel(sendText(LANG, 'emailLabel')).fill('bruno@example.com');
  const taken = page.getByRole('alert').filter({ hasText: sendText(LANG, 'booking.taken') });
  await submitWhenChecked(form, taken);

  await expect(taken).toBeFocused();
  expect(agenda.posted.at(-1)).toMatchObject({ start: chosen });
  await expect(form.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(radios).toHaveCount(before - (MINUTES / 30) * 2);
});
