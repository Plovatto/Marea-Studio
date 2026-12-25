import type { Page } from '@playwright/test';

const HIDE_TEXT = (element: Element) => {
  const nodes = [element, ...element.querySelectorAll('*')];
  for (const node of nodes) {
    if (node instanceof HTMLElement) {
      node.style.setProperty('color', 'transparent', 'important');
      node.style.setProperty('text-shadow', 'none', 'important');
    }
  }
};

const SHOW_TEXT = (element: Element) => {
  const nodes = [element, ...element.querySelectorAll('*')];
  for (const node of nodes) {
    if (node instanceof HTMLElement) {
      node.style.removeProperty('color');
      node.style.removeProperty('text-shadow');
    }
  }
};

export async function worstContrast(page: Page, selector: string) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  const ink = await target.evaluate((element) => getComputedStyle(element).color);
  await target.evaluate(HIDE_TEXT);
  const box = await target.boundingBox();
  if (!box) throw new Error(`${selector} is not drawn`);
  const picture = await page.screenshot({ clip: box });
  await target.evaluate(SHOW_TEXT);
  return page.evaluate(
    async ([encoded, color]) => {
      const bytes = Uint8Array.from(atob(encoded ?? ''), (letter) => letter.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no canvas');
      context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const linear = (value: number) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      };
      const light = (red: number, green: number, blue: number) =>
        0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
      const [inkRed = 0, inkGreen = 0, inkBlue = 0] =
        (color ?? '').match(/[\d.]+/g)?.map(Number) ?? [];
      const own = light(inkRed, inkGreen, inkBlue);
      let worst = Number.POSITIVE_INFINITY;
      for (let at = 0; at < data.length; at += 16) {
        const other = light(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
        const ratio = (Math.max(own, other) + 0.05) / (Math.min(own, other) + 0.05);
        worst = Math.min(worst, ratio);
      }
      return worst;
    },
    [picture.toString('base64'), ink],
  );
}
