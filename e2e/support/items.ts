import { expect, type Locator, type Page } from '@playwright/test';
import { createSite, signIn, ui } from './studio.ts';

export const TARGETS = [
  { name: 'benefit card', selector: '#benefits01 .mb-grid > li' },
  { name: 'plan card', selector: '#pricing0001 .mb-grid > li' },
  { name: 'FAQ item', selector: '#faq0000001 .mb-grid > li' },
] as const;

export async function openEditor(page: Page, label: string) {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-${label}-${run}@example.com`);
  await createSite(page, label, `e2e-${label}-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
}

export async function centerOf(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error('not drawn');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

export const placeOf = (item: Locator) =>
  item.evaluate((node) => {
    const read = (name: string) => Number(node.style.getPropertyValue(name) || 0);
    return {
      moved: node.hasAttribute('data-moved'),
      x: read('--mb-dx'),
      y: read('--mb-dy'),
      layer: read('--mb-layer'),
    };
  });

export const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const insideItsSection = (item: Locator) =>
  item.evaluate((node) => {
    const section = node.closest('section');
    if (!section) return null;
    const around = section.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return {
      left: box.left - around.left,
      right: around.right - box.right,
      top: box.top - around.top,
      bottom: around.bottom - box.bottom,
    };
  });

export async function expectInside(item: Locator, label: string) {
  const room = await insideItsSection(item);
  if (!room) throw new Error('no section');
  for (const [side, value] of Object.entries(room)) {
    expect(value, `${label}: ${side}`).toBeGreaterThanOrEqual(-1);
  }
}
