import type { Page } from '@playwright/test';
import { STUDIO } from './studio.ts';

const revs = new Map<string, number>();

export async function saveDraft(page: Page, siteId: string, site: unknown) {
  let rev = revs.get(siteId) ?? 1;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await page.request.post(`${STUDIO}/editar/${siteId}/rascunho`, {
      data: { rev, site },
      headers: { origin: new URL(page.url()).origin },
    });
    rev += 1;
    if (response.ok()) {
      revs.set(siteId, rev);
      return;
    }
  }
  throw new Error('the draft could not be saved');
}
