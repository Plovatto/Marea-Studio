import type { Page } from '@playwright/test';

export async function stubCheckFrame(page: Page) {
  let frames = 0;
  await page.route('**/verificar/*', (route) => {
    frames += 1;
    const siteId = new URL(route.request().url()).pathname.split('/')[2] ?? '';
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><script>const give=()=>parent.postMessage({type:'marea.check',token:'e2e-token',siteId:'${siteId}'},'*');give();addEventListener('message',(event)=>{if(event.data&&event.data.type==='marea.check.refresh')give()})</script>`,
    });
  });
  return { frames: () => frames };
}
