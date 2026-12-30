import { readFileSync } from 'node:fs';
import { apps, createTranslator, testimonials, type Locale } from '@marea/i18n';
import { testimonialSend } from '@marea/i18n/site';
import { expect, type Locator, type Page } from '@playwright/test';
import { stubCheckFrame } from './check-frame.ts';
import { createSite, STUDIO, ui } from './studio.ts';
import { expectTargetsBigEnough, openVisitorForm } from './visitor-form.ts';

const SITES_PORT = 5174;
const WIDTHS = [320, 390];

const appsText = createTranslator(apps);
const hostedText = createTranslator(testimonials);
const sendText = createTranslator(testimonialSend);

const stubVisitorService = async (page: Page) => {
  const sent: unknown[] = [];
  const check = await stubCheckFrame(page);
  await page.route('**/api/depoimento/enviar', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ ok: true }),
    });
  });
  return { sent, frames: check.frames };
};

const SAMPLE_SITE = JSON.parse(
  readFileSync(new URL('../../packages/schema/examples/basic-site.json', import.meta.url), 'utf8'),
) as { sections: { id: string }[]; i18n: object };

const TESTIMONIALS = 'testimsec1';

const draftIn = (lang: Locale) => ({
  ...SAMPLE_SITE,
  apps: {
    testimonial_requests: { enabled: true, config: { sectionId: TESTIMONIALS } },
  },
  i18n: { ...SAMPLE_SITE.i18n, main: lang, enabled: [lang], overrides: {} },
});

async function saveDraft(page: Page, siteId: string, lang: Locale) {
  for (let rev = 1; rev <= 6; rev += 1) {
    const response = await page.request.post(`${STUDIO}/editar/${siteId}/rascunho`, {
      data: { rev, site: draftIn(lang) },
      headers: { origin: new URL(page.url()).origin },
    });
    if (response.ok()) return;
  }
  throw new Error('the draft could not be saved');
}

async function openEditorOfNewSite(page: Page, slug: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(STUDIO);
  const known = await page
    .locator('a[href^="/editar/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  await createSite(page, `Testimonials ${slug}`, slug);
  const own = known.map((href) => `:not([href="${href}"])`).join('');
  await page
    .locator(`a[href^="/editar/"]${own}`)
    .filter({ hasText: new RegExp(`^${ui('editSite')}$`) })
    .click();
  await expect(page.getByTestId('frame')).toBeVisible();
  return /\/editar\/([^/?#]+)/.exec(page.url())?.[1] ?? '';
}

async function publish(page: Page) {
  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();
}

async function publishInEnglishWithTheSwitch(page: Page, slug: string) {
  await openEditorOfNewSite(page, slug);
  await page.getByRole('tab', { name: appsText('en', 'tabLabel'), exact: true }).click();
  await page
    .getByRole('button', {
      name: `${appsText('en', 'open')}: ${hostedText('en', 'name')}`,
      exact: true,
    })
    .click();
  const turnOn = page.getByRole('switch', { name: appsText('en', 'enable'), exact: true });
  await turnOn.click();
  await expect(turnOn).toBeChecked();
  await publish(page);
}

async function publishInGerman(page: Page, slug: string) {
  const siteId = await openEditorOfNewSite(page, slug);
  await saveDraft(page, siteId, 'de');
  await page.reload();
  await expect(page.getByTestId('frame')).toBeVisible();
  await publish(page);
  return siteId;
}

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const focusedInside = (form: Locator) =>
  form.evaluate((element) => {
    const active = document.activeElement;
    if (!active || !element.contains(active) || active.tagName === 'IFRAME') return null;
    const box = active.getBoundingClientRect();
    const type = active.getAttribute('type');
    return {
      kind: type ? `${active.tagName.toLowerCase()}:${type}` : active.tagName.toLowerCase(),
      top: box.top + window.scrollY,
    };
  });

async function tabOrderInside(page: Page, form: Locator, submit: Locator) {
  const visited: { kind: string; top: number }[] = [];
  const first = await focusedInside(form);
  if (first) visited.push(first);
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    const stop = await focusedInside(form);
    if (stop) visited.push(stop);
    if (await submit.evaluate((button) => button === document.activeElement)) break;
  }
  return visited;
}

async function checkTheForm(page: Page, lang: Locale, address: string) {
  const service = await stubVisitorService(page);
  const form = await openVisitorForm(page, address);
  const submit = form.getByRole('button', { name: sendText(lang, 'button'), exact: true });
  const radios = form.getByRole('radio');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
    await expectTargetsBigEnough(radios, 2);
  }

  await form.getByLabel(sendText(lang, 'nameLabel')).focus();
  const order = await tabOrderInside(page, form, submit);
  expect(order.map((stop) => stop.kind)).toEqual([
    'input:text',
    'input:text',
    'textarea',
    'input:radio',
    'button:submit',
  ]);
  for (let index = 1; index < order.length; index += 1) {
    const before = order[index - 1];
    const after = order[index];
    expect(after && before && after.top >= before.top).toBe(true);
  }

  await form.getByLabel(sendText(lang, 'nameLabel')).fill('Ana Núñez');
  await form.getByLabel(sendText(lang, 'textLabel')).fill('Great service 😀');
  await radios.first().check();
  await expect.poll(() => service.frames()).toBeGreaterThan(0);
  await expect(async () => {
    await submit.click({ timeout: 2000 });
    await expect(page.getByText(sendText(lang, 'sentTitle'), { exact: true })).toBeVisible({
      timeout: 2000,
    });
  }).toPass();

  await expect(page.locator(':focus')).toContainText(sendText(lang, 'sentTitle'));
  expect(service.sent.length).toBeGreaterThan(0);
  expect(service.sent[0]).toMatchObject({
    author: 'Ana Núñez',
    text: 'Great service 😀',
    showName: true,
    lang,
  });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
  }
}

export async function checkTestimonialForm(page: Page) {
  const run = Date.now().toString(36);
  const english = `e2e-testimonial-en-${run}`;
  const german = `e2e-testimonial-de-${run}`;

  await publishInEnglishWithTheSwitch(page, english);
  await checkTheForm(page, 'en', `http://${english}.localhost:${String(SITES_PORT)}/`);

  await publishInGerman(page, german);
  await checkTheForm(page, 'de', `http://${german}.localhost:${String(SITES_PORT)}/`);
}
