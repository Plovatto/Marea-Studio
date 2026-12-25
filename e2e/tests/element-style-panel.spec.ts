import { createTranslator, elementStyle, templates } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { openEditor, publishSite, ui } from '../support/studio.ts';

const text = createTranslator(elementStyle);
const templateText = createTranslator(templates);

const HERO = 'hero000001';
const OFFSET_KEYS = 3;

const painted = (page: Page) =>
  page.evaluate((id) => {
    const target = document.getElementById(id);
    if (!target) return null;
    const style = getComputedStyle(target);
    return { image: style.backgroundImage, shadow: style.boxShadow };
  }, HERO);

const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

test('a gradient and a shadow are built in the style panel, undone and published', async ({
  page,
}) => {
  const { slug } = await openEditor(page, 'style-panel', 'Style panel');
  await page.getByRole('button', { name: templateText('en', 'heroName'), exact: true }).click();
  await page.getByRole('tab', { name: text('en', 'tab'), exact: true }).click();

  await page.getByRole('button', { name: text('en', 'layerAdd') }).click();
  await page.getByLabel(text('en', 'fillType', { n: 1 })).selectOption('linear');
  await expect
    .poll(() => painted(page))
    .toMatchObject({
      image: expect.stringContaining('linear-gradient'),
    });

  await page.getByRole('button', { name: text('en', 'groupShadows'), exact: true }).click();
  await page.getByRole('button', { name: text('en', 'shadowAdd') }).click();
  await expect.poll(async () => (await painted(page))?.shadow).not.toBe('none');

  const down = slider(page, text('en', 'shadowY'));
  const before = await down.inputValue();
  await down.focus();
  for (let press = 0; press < OFFSET_KEYS; press += 1) await page.keyboard.press('ArrowRight');
  await expect(down).toHaveValue(String(Number(before) + OFFSET_KEYS));

  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect(down).toHaveValue(before);
  await page.getByRole('button', { name: ui('undo'), exact: true }).click();
  await expect.poll(async () => (await painted(page))?.shadow).toBe('none');
  expect((await painted(page))?.image).toContain('linear-gradient');
  await page.getByRole('button', { name: ui('redo'), exact: true }).click();
  await expect.poll(async () => (await painted(page))?.shadow).not.toBe('none');

  const address = await publishSite(page, slug);
  await page.goto(address);
  await expect(page.locator(`#${HERO}`)).toBeVisible();
  const published = await painted(page);
  expect(published?.image).toContain('linear-gradient');
  expect(published?.shadow).not.toBe('none');
});
