import { expect, type Locator, type Page } from '@playwright/test';

const TOUCH_TARGET = 44;

export async function openVisitorForm(page: Page, address: string) {
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  const form = page.locator('form.mb-contact-form');
  await form.scrollIntoViewIfNeeded();
  await expect(form).toBeVisible();
  return form;
}

export async function expectTargetsBigEnough(choices: Locator, count?: number) {
  const sizes = await choices.evaluateAll((inputs) =>
    inputs.map((input) => {
      const box = (input.closest('label') ?? input).getBoundingClientRect();
      return { width: box.width, height: box.height };
    }),
  );
  if (count === undefined) expect(sizes.length).toBeGreaterThan(0);
  else expect(sizes).toHaveLength(count);
  for (const size of sizes) {
    expect(size.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(size.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
}
