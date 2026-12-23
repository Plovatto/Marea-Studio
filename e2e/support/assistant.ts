import type { Page } from '@playwright/test';

export const PINK_BUTTON_CALL = {
  name: 'create_custom_style',
  args: { kind: 'buttons', style: { name: 'Pink neon', fill: '#c2185b', radius: 999 } },
};

export async function fakeAssistant(page: Page, calls: readonly unknown[]) {
  const asked: unknown[] = [];
  await page.route('**/editar/*/assistente', async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({
      json: { calls, reply: null, limited: false, talk: null, usage: { used: 1, quota: 30 } },
    });
  });
  return asked;
}
