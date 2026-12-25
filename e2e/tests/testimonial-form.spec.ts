import { apps, createTranslator, testimonials, testimonialSend, type Locale } from '@marea/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { createSite, signIn, uiIn } from '../support/studio.ts';

const SITES_PORT = 5174;
const WIDTHS = [320, 390];
const TOUCH_TARGET = 44;

const appsText = createTranslator(apps);
const hostedText = createTranslator(testimonials);
const sendText = createTranslator(testimonialSend);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const stubVisitorService = async (page: Page) => {
  const sent: unknown[] = [];
  let frames = 0;
  await page.route('**/verificar/*', (route) => {
    frames += 1;
    const siteId = new URL(route.request().url()).pathname.split('/')[2] ?? '';
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><script>parent.postMessage({type:'marea.check',token:'e2e-token',siteId:'${siteId}'},'*')</script>`,
    });
  });
  await page.route('**/api/depoimento/enviar', (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ ok: true }),
    });
  });
  return { sent, frames: () => frames };
};

async function publishWithTheApp(page: Page, lang: Locale, run: string) {
  const text = uiIn(lang);
  const slug = `e2e-testimonial-${lang.toLowerCase()}-${run}`;
  await signIn(page, `${slug}@example.com`, lang);
  await createSite(page, `Testimonials ${lang} ${run}`, slug, lang);
  await page.getByRole('link', { name: text('editSite'), exact: true }).click();

  await page.getByRole('tab', { name: appsText(lang, 'tabLabel'), exact: true }).click();
  await page
    .getByRole('button', {
      name: `${appsText(lang, 'open')}: ${hostedText(lang, 'name')}`,
      exact: true,
    })
    .click();
  const turnOn = page.getByRole('switch', { name: appsText(lang, 'enable'), exact: true });
  await turnOn.click();
  await expect(turnOn).toBeChecked();

  await page.getByRole('button', { name: text('publish'), exact: true }).click();
  await expect(page.getByText(text('publishedStatus'), { exact: true })).toBeVisible();
  return `http://${slug}.localhost:${String(SITES_PORT)}/`;
}

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function expectChoicesBigEnough(radios: Locator) {
  const sizes = await radios.evaluateAll((inputs) =>
    inputs.map((input) => {
      const box = (input.closest('label') ?? input).getBoundingClientRect();
      return { width: box.width, height: box.height };
    }),
  );
  expect(sizes).toHaveLength(2);
  for (const size of sizes) {
    expect(size.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(size.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
}

const focusedInside = (form: Locator) =>
  form.evaluate((element) => {
    const active = document.activeElement;
    if (!active || !element.contains(active) || active.tagName === 'IFRAME') return null;
    const box = active.getBoundingClientRect();
    const type = active.getAttribute('type');
    return {
      kind: type ? `${active.tagName.toLowerCase()}:${type}` : active.tagName.toLowerCase(),
      top: box.top,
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
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  const form = page.locator('form.mb-contact-form');
  await form.scrollIntoViewIfNeeded();
  await expect(form).toBeVisible();
  const submit = form.getByRole('button', { name: sendText(lang, 'button'), exact: true });
  const radios = form.getByRole('radio');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page)).toBe(0);
    await expectChoicesBigEnough(radios);
  }

  await form.getByLabel(sendText(lang, 'nameLabel')).focus();
  const order = await tabOrderInside(page, form, submit);
  expect(order.map((stop) => stop.kind)).toEqual([
    'input:text',
    'input:text',
    'textarea',
    'input:radio',
    'button',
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

for (const lang of ['en', 'de'] as const) {
  test(`the testimonial form of a published page works on a phone in ${lang}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale: lang === 'de' ? 'de-DE' : 'en-US' });
    const page = await context.newPage();
    const address = await publishWithTheApp(page, lang, Date.now().toString(36));

    await checkTheForm(page, lang, address);
    await context.close();
  });
}
