import { expect, type Page } from '@playwright/test';

export async function checkStatisticsBeacon(page: Page, address: string) {
  const posts: unknown[] = [];
  await page.route('**/api/estatisticas/contar', (route) => {
    posts.push(route.request().postDataJSON());
    return route.fulfill({
      status: 202,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ ok: true }),
    });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(address);

  await expect.poll(() => posts).toEqual([{ kind: 'visit' }]);
  await page.locator('.mb-button[data-stat$=".cta"]').first().click();
  await expect.poll(() => posts).toHaveLength(2);
  expect(posts[1]).toMatchObject({ kind: 'click', button: expect.stringMatching(/\.cta$/u) });
  expect(await page.context().cookies(address)).toEqual([]);
}
