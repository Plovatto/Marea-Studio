import { admin, createTranslator, panelAssistant } from '@marea/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openSeededPanel } from '../support/panel-seed.ts';
import { sideways, STUDIO } from '../support/studio.ts';

const adminText = createTranslator(admin);
const assistantText = createTranslator(panelAssistant);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const WIDTHS = [320, 390, 1440] as const;
const HEIGHT = 800;
const TARGET = 44;
const SHORT = [
  { width: 320, height: 568 },
  { width: 667, height: 375 },
] as const;

const usableWidth = (page: Page) => page.evaluate(() => document.documentElement.clientWidth);

async function expectInside(page: Page, control: Locator, minimumHeight = 0) {
  const size = await control.boundingBox();
  const room = await usableWidth(page);
  const viewport = page.viewportSize();
  expect(size?.height ?? 0).toBeGreaterThanOrEqual(minimumHeight);
  expect(size?.x ?? 0).toBeGreaterThanOrEqual(-0.5);
  expect((size?.x ?? 0) + (size?.width ?? 0)).toBeLessThanOrEqual(room + 0.5);
  expect(size?.y ?? 0).toBeGreaterThanOrEqual(-0.5);
  expect((size?.y ?? 0) + (size?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 0.5);
}

async function fakeAssistantServer(page: Page) {
  const posts: { kind: string; message?: string }[] = [];
  let accepted = false;
  await page.route('**/admin/*/assistente', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') {
      await route.fulfill({ json: { accepted } });
      return;
    }
    const body = request.postDataJSON() as (typeof posts)[number];
    posts.push(body);
    if (body.kind === 'accept') accepted = true;
    await route.fulfill({
      json:
        body.kind === 'accept'
          ? { accepted: true }
          : { intent: 'plans_past_due', available: true, value: 3 },
    });
  });
  return posts;
}

for (const lang of ['en', 'de'] as const) {
  test.describe(`panel assistant in ${lang}`, () => {
    test('asks, answers from the catalog and fits every width with reachable controls', async ({
      page,
    }) => {
      const siteId = await openSeededPanel(page, lang);
      const posts = await fakeAssistantServer(page);
      const title = assistantText(lang, 'title');
      let first = true;

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: HEIGHT });
        await page.goto(`${STUDIO}/admin/${siteId}`);
        const toggle = page.getByRole('button', { name: title, exact: true });
        await expect(toggle).toBeVisible();
        const toggleBox = await toggle.boundingBox();
        expect(toggleBox?.height ?? 0).toBeGreaterThanOrEqual(TARGET);
        expect(toggleBox?.width ?? 0).toBeGreaterThanOrEqual(TARGET);
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const panel = page.getByRole('complementary', { name: title });
        await expect(panel).toBeVisible();

        if (first) {
          const accept = page.getByRole('button', { name: assistantText(lang, 'noticeAccept') });
          await expect(accept).toBeFocused();
          await expect.poll(() => sideways(page)).toBe(0);
          await accept.click();
          first = false;
        }

        const input = page.getByLabel(assistantText(lang, 'inputLabel'));
        await expect(input).toBeFocused();
        const box = await panel.boundingBox();
        const room = await usableWidth(page);
        if (width >= 1024) {
          expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(room);
          expect(Math.round(box?.width ?? 0)).toBe(360);
        } else {
          expect(Math.round(box?.y ?? -1)).toBe(0);
          expect(Math.round(box?.height ?? 0)).toBe(HEIGHT);
          expect((box?.width ?? 0) + (box?.x ?? 0)).toBeCloseTo(room, 0);
        }
        const suggestions = await panel
          .getByRole('list', { name: assistantText(lang, 'suggestions') })
          .getByRole('button')
          .all();
        expect(suggestions.length).toBeGreaterThan(0);
        for (const chip of suggestions) await expectInside(page, chip, TARGET);

        await input.fill(assistantText(lang, 'chipLate'));
        await page.getByRole('button', { name: assistantText(lang, 'send') }).click();
        const answer = assistantText(lang, 'answerPlansPastDue', { count: '3' });
        await expect(panel.getByRole('listitem').filter({ hasText: answer })).toBeVisible();
        await expect(panel.getByRole('status')).toHaveText(new RegExp(answer));
        await expect(input).toBeFocused();
        const link = panel.getByRole('link', {
          name: assistantText(lang, 'openScreen', {
            screen: adminText(lang, 'panelNavSubscribers'),
          }),
        });
        await expect(link).toHaveAttribute('href', `/admin/${siteId}/assinantes`);

        await expect.poll(() => sideways(page)).toBe(0);
        await expect(
          panel.getByRole('list', { name: assistantText(lang, 'suggestions') }),
        ).toBeHidden();
        const controls = [
          link,
          panel.getByRole('button', { name: assistantText(lang, 'close') }),
          panel.getByRole('button', { name: assistantText(lang, 'send') }),
        ];
        for (const control of controls) await expectInside(page, control, TARGET);

        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(toggle).toBeFocused();
      }

      expect(posts.filter(({ kind }) => kind === 'accept')).toHaveLength(1);
      expect(posts.filter(({ kind }) => kind === 'ask')).toHaveLength(WIDTHS.length);
    });

    for (const viewport of SHORT) {
      test(`keeps the composer reachable at ${String(viewport.width)}x${String(viewport.height)}`, async ({
        page,
      }) => {
        const siteId = await openSeededPanel(page, lang);
        await fakeAssistantServer(page);
        await page.setViewportSize(viewport);
        await page.goto(`${STUDIO}/admin/${siteId}`);
        await page.getByRole('button', { name: assistantText(lang, 'title'), exact: true }).click();
        await page.getByRole('button', { name: assistantText(lang, 'noticeAccept') }).click();

        const input = page.getByLabel(assistantText(lang, 'inputLabel'));
        const send = page.getByRole('button', { name: assistantText(lang, 'send') });
        await expect(input).toBeFocused();
        await expectInside(page, send, TARGET);
        await expectInside(page, input);

        await input.fill(assistantText(lang, 'chipLate'));
        await send.click();
        const answer = assistantText(lang, 'answerPlansPastDue', { count: '3' });
        const panel = page.getByRole('complementary', { name: assistantText(lang, 'title') });
        await expect(panel.getByRole('listitem').filter({ hasText: answer })).toBeInViewport();
        await expectInside(page, send, TARGET);
        await expect.poll(() => sideways(page)).toBe(0);
      });
    }

    test('closes the drawer and moves to the opened screen on a phone', async ({ page }) => {
      const siteId = await openSeededPanel(page, lang);
      await fakeAssistantServer(page);
      await page.setViewportSize({ width: 390, height: HEIGHT });
      await page.goto(`${STUDIO}/admin/${siteId}`);
      await page.getByRole('button', { name: assistantText(lang, 'title'), exact: true }).click();
      await page.getByRole('button', { name: assistantText(lang, 'noticeAccept') }).click();
      await page
        .getByLabel(assistantText(lang, 'inputLabel'))
        .fill(assistantText(lang, 'chipLate'));
      await page.getByRole('button', { name: assistantText(lang, 'send') }).click();

      await page
        .getByRole('link', {
          name: assistantText(lang, 'openScreen', {
            screen: adminText(lang, 'panelNavSubscribers'),
          }),
        })
        .click();

      await expect(page).toHaveURL(new RegExp(`/admin/${siteId}/assinantes`));
      await expect(
        page.getByRole('complementary', { name: assistantText(lang, 'title') }),
      ).toBeHidden();
      await expect(page.locator('main')).toBeFocused();
    });
  });
}
