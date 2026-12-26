import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { admin, bookingPanel, createTranslator } from '@marea/i18n';
import { bookingConfigSchema, bookingVersion } from '@marea/schema';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { saveDraft } from '../support/draft.ts';
import { openEditor, publishSite, sideways, STUDIO } from '../support/studio.ts';

const adminText = createTranslator(admin);
const panelText = createTranslator(bookingPanel);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const SITES_PORT = 5174;
const TARGET = 44;
const SECTION = 'bookingsec1';
const SERVICE = 'service001a';

const SAMPLE_SITE = JSON.parse(
  readFileSync(new URL('../../packages/schema/examples/basic-site.json', import.meta.url), 'utf8'),
) as object;

const config = bookingConfigSchema.parse({
  sectionId: SECTION,
  services: [{ id: SERVICE, name: 'Haircut', minutes: 60, price: { type: 'on_request' } }],
  days: [0, 1, 2, 3, 4, 5, 6],
  opens: 480,
  closes: 1080,
  step: 60,
  timeZone: 'UTC',
  confirm: 'approval',
  ownerSaved: true,
});

const tomorrowAt = (hour: number) => {
  const today = new Date();
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1, hour);
};

async function book(
  request: APIRequestContext,
  slug: string,
  { start, name, phone }: { start: number; name: string; phone: string },
) {
  const response = await request.post(`${STUDIO}/api/agenda/reservar`, {
    headers: {
      origin: `http://${slug}.localhost:${String(SITES_PORT)}`,
      'content-type': 'text/plain;charset=UTF-8',
      'cf-connecting-ip': `10.${[1, 2, 3].map(() => String(randomInt(1, 255))).join('.')}`,
    },
    data: JSON.stringify({
      requestId: `e2e-${randomUUID()}`,
      form: bookingVersion(config),
      serviceId: SERVICE,
      start,
      name,
      phoneCountry: 'BR',
      phone,
      email: '',
      turnstile: 'e2e-token',
    }),
  });
  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({ status: 'pending' });
}

async function publishAgenda(page: Page, siteId: string, slug: string) {
  await saveDraft(page, siteId, { ...SAMPLE_SITE, apps: { booking: { enabled: true, config } } });
  await page.reload();
  await expect(page.getByTestId('frame')).toBeVisible();
  await publishSite(page, slug);
}

test('the owner answers a booking made on the public endpoint, from the panel', async ({
  page,
  request,
}) => {
  const { siteId, slug } = await openEditor(page, 'agenda-panel');
  await publishAgenda(page, siteId, slug);
  await book(request, slug, {
    start: tomorrowAt(10),
    name: 'Ana Souza',
    phone: '+55 11 91234-5678',
  });
  await book(request, slug, { start: tomorrowAt(11), name: 'Caio Lima', phone: '11 98888-7777' });

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${STUDIO}/admin/${siteId}`);
  await page
    .getByRole('navigation', { name: adminText('en', 'adminTitle') })
    .getByRole('link', { name: adminText('en', 'panelNavBooking') })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: adminText('en', 'panelNavBooking') }),
  ).toBeVisible();

  const pending = page.getByRole('region', { name: panelText('en', 'pendingTitle') });
  const ana = pending.getByRole('listitem').filter({ hasText: 'Ana Souza' });
  const caio = pending.getByRole('listitem').filter({ hasText: 'Caio Lima' });
  await expect(ana).toHaveCount(1);
  await expect(caio).toHaveCount(1);
  await expect.poll(() => sideways(page)).toBe(0);
  await expect(caio.getByText('+5511988887777')).toBeVisible();
  await expect(caio.getByRole('link', { name: /WhatsApp/u })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/5511988887777\?text=/u,
  );

  const chat = ana.getByRole('link', { name: /WhatsApp/u });
  await expect(chat).toHaveAttribute('href', /^https:\/\/wa\.me\/5511912345678\?text=/u);
  await expect(chat).toHaveAttribute('rel', /noopener/u);
  await expect(chat).toHaveAttribute('target', '_blank');
  for (const control of [
    chat,
    ana.getByRole('button', { name: adminText('en', 'bookingApprove') }),
    ana.getByRole('button', { name: adminText('en', 'bookingDecline') }),
  ]) {
    expect((await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(TARGET);
  }

  await ana.getByRole('button', { name: adminText('en', 'bookingApprove') }).click();
  const done = page.getByRole('status');
  await expect(done).toHaveText(adminText('en', 'actDone'));
  await expect(done).toBeFocused();
  await expect(pending.getByText('Ana Souza')).toHaveCount(0);

  await caio.getByRole('button', { name: adminText('en', 'bookingDecline') }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await expect(pending.getByText(panelText('en', 'pendingEmpty'))).toBeVisible();

  const day = page.locator('section[aria-labelledby="booking-day"]');
  await page.getByRole('link', { name: panelText('en', 'dayNext') }).click();
  const booked = day.getByRole('listitem').filter({ hasText: 'Ana Souza' });
  await expect(booked.getByText(panelText('en', 'statusConfirmed'))).toBeVisible();
  await expect(
    day
      .getByRole('listitem')
      .filter({ hasText: 'Caio Lima' })
      .getByText(panelText('en', 'statusDeclined')),
  ).toBeVisible();

  const cancel = booked.getByRole('button', { name: adminText('en', 'bookingCancel') });
  await cancel.click();
  await expect(booked.getByText(panelText('en', 'statusConfirmed'))).toBeVisible();
  await booked.getByLabel(adminText('en', 'bookingConfirmCancel')).check();
  await cancel.click();
  await expect(page.getByRole('status')).toBeVisible();
  await expect(booked.getByText(panelText('en', 'statusCanceled'))).toBeVisible();
  expect(new URL(page.url()).searchParams.get('dia')).not.toBeNull();
  await expect.poll(() => sideways(page)).toBe(0);
});
