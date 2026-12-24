import { admin, createTranslator, panelAssistant } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { openSeededPanel } from '../support/panel-seed.ts';
import { sideways, STUDIO } from '../support/studio.ts';

const adminText = createTranslator(admin);
const assistantText = createTranslator(panelAssistant);

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const WIDTHS = [320, 390, 1440] as const;
const HEIGHT = 800;
const TARGET = 44;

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
        if (width >= 1024) {
          expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(width);
          expect(Math.round(box?.width ?? 0)).toBe(360);
        } else {
          expect(Math.round(box?.y ?? -1)).toBe(0);
          expect(Math.round(box?.height ?? 0)).toBe(HEIGHT);
          expect((box?.width ?? 0) + (box?.x ?? 0)).toBeCloseTo(width, 0);
        }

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
        const controls = [
          link,
          panel.getByRole('button', { name: assistantText(lang, 'close') }),
          panel.getByRole('button', { name: assistantText(lang, 'send') }),
          ...(await panel
            .getByRole('list', { name: assistantText(lang, 'suggestions') })
            .getByRole('button')
            .all()),
        ];
        for (const control of controls) {
          const size = await control.boundingBox();
          expect(size?.height ?? 0).toBeGreaterThanOrEqual(TARGET);
          const room = (size?.x ?? 0) + (size?.width ?? 0);
          expect(room).toBeLessThanOrEqual(width + 0.5);
          expect(size?.x ?? 0).toBeGreaterThanOrEqual(-0.5);
        }

        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(toggle).toBeFocused();
      }

      expect(posts.filter(({ kind }) => kind === 'accept')).toHaveLength(1);
      expect(posts.filter(({ kind }) => kind === 'ask')).toHaveLength(WIDTHS.length);
    });
  });
}
