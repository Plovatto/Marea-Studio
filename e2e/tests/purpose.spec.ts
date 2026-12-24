import { createTranslator, purpose, studio } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const purposeText = createTranslator(purpose);
const studioText = createTranslator(studio);
type Messages = (typeof purpose)['messages']['pt-BR'];
type PlainKey = {
  [K in keyof Messages]: Messages[K] extends `${string}{${string}` ? never : K;
}[keyof Messages];
const say = (key: PlainKey) => purposeText('en', key);

const vibeTile = (page: Page, key: PlainKey) =>
  page.locator('label', {
    has: page.getByRole('radio', { name: new RegExp(`^${say(key)}`) }),
  });

const WIDTHS = [320, 390, 1440];

async function expectChoicesInside(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await expect
    .poll(() =>
      page.evaluate((viewport) => {
        const form = document.querySelector('.start-form');
        if (!form) return 'missing form';
        const outside = [
          ...form.querySelectorAll('.start-goals button, .start-vibes label, .start-vibes button'),
        ].filter((element) => {
          const box = element.getBoundingClientRect();
          return box.left < -0.5 || box.right > viewport + 0.5;
        });
        return `${String(outside.length)} outside, ${String(form.scrollWidth - form.clientWidth)} scroll`;
      }, width),
    )
    .toBe('0 outside, 0 scroll');
}

async function expectTouchTargets(page: Page) {
  const heights = await page
    .locator('.start-goals button, .start-vibes label')
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
  expect(heights).toHaveLength(12);
  for (const height of heights) expect(height).toBeGreaterThanOrEqual(43.5);
}

test('goals and vibe travel from the start screen as ids and stay editable in the editor', async ({
  page,
}) => {
  const run = Date.now().toString(36);
  await page.route('**/comecar/criar', (route) =>
    route.fulfill({ json: { siteId: page.url().split('/')[4] } }),
  );
  const created = page.waitForRequest((request) => request.url().endsWith('/comecar/criar'));

  await signIn(page, `e2e-purpose-${run}@example.com`);
  await createSite(page, 'Purpose flow', `e2e-purpose-${run}`);
  await page.getByRole('link', { name: studioText('en', 'startLink'), exact: true }).click();
  await page.waitForLoadState('networkidle');

  for (const width of WIDTHS) await expectChoicesInside(page, width);
  await page.setViewportSize({ width: 390, height: 900 });
  await expectTouchTargets(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.getByRole('button', { name: say('goalSell'), exact: true }).click();
  await page.getByRole('button', { name: say('goalBook'), exact: true }).click();
  await expect(page.getByRole('button', { name: say('goalOther'), exact: true })).toBeDisabled();
  await expect(page.getByText(purposeText('en', 'goalsLimit', { max: 2 }))).toBeVisible();
  await vibeTile(page, 'vibePremium').click();
  await page
    .getByLabel(studioText('en', 'startLabel'))
    .fill('A neighbourhood bakery with fresh bread');
  await page.getByRole('button', { name: studioText('en', 'startSubmit'), exact: true }).click();

  await expect(page.getByTestId('canvas').locator('.mb-site').first()).toBeVisible();
  expect((await created).postDataJSON()).toMatchObject({
    description: 'A neighbourhood bakery with fresh bread',
    goals: ['sell', 'book'],
    vibe: 'premium',
  });

  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  await page.getByRole('button', { name: say('panelTitle') }).click();
  await page.getByRole('button', { name: say('goalEvent'), exact: true }).click();
  await vibeTile(page, 'vibeNatural').click();
  await page.getByRole('button', { name: ui('publish'), exact: true }).click();
  await expect(page.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();

  await page.reload();
  await page.getByRole('tab', { name: ui('tabAppearance') }).click();
  await expect(page.getByRole('button', { name: say('panelTitle') })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(page.getByRole('button', { name: say('goalEvent'), exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByRole('radio', { name: new RegExp(`^${say('vibeNatural')}`) }),
  ).toBeChecked();
});
