import { createTranslator, phone } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { ui } from './studio.ts';

const phoneText = createTranslator(phone);
const p = (key: Parameters<typeof phoneText>[1]) => phoneText('en', key);

const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
  { width: 768, height: 1024 },
] as const;

const SHEETS = [
  { button: p('sections'), dialog: p('sections') },
  { button: ui('tabAdd'), dialog: ui('tabAdd') },
  { button: p('style'), dialog: p('style') },
  { button: p('ai'), dialog: p('ai') },
  { button: p('barPublish'), dialog: ui('publish') },
] as const;

const bar = (page: Page) => page.getByRole('navigation', { name: p('barLabel') });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

const overflow = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    const wide = (element: Element | null) =>
      element ? element.scrollWidth - element.clientWidth : 0;
    const visible = document.querySelector('[role="dialog"]:not([hidden])');
    return {
      page: root.scrollWidth - root.clientWidth,
      canvas: wide(document.querySelector('[data-testid="canvas"]')),
      sheet: wide(visible),
      sheetBody: wide(visible?.querySelector('.overflow-y-auto') ?? null),
    };
  });

const smallTargets = (page: Page, selector: string) =>
  page.evaluate((scope) => {
    const found: string[] = [];
    const controls =
      'button, a[href], select, textarea, summary, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="color"])';
    for (const element of Array.from(document.querySelectorAll(scope)).flatMap((root) =>
      Array.from(root.querySelectorAll(controls)),
    )) {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || element.closest('.sr-only')) continue;
      const inline = element instanceof HTMLAnchorElement;
      if (box.height < 43.5 || (!inline && box.width < 43.5)) {
        found.push(
          `${element.tagName.toLowerCase()} ${element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 24)} ${String(Math.round(box.width))}x${String(Math.round(box.height))}`,
        );
      }
    }
    return found;
  }, selector);

async function fingerDrag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= 8; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 },
      ],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

export function phoneShellTests(shared: () => Page, reopen: () => Promise<void>) {
  let page!: Page;

  test.beforeAll(async () => {
    page = shared();
    await reopen();
  });

  test('the phone shell has a top bar, the page and a bar of five tools, never wider than the screen', async () => {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await expect(bar(page).getByRole('button')).toHaveText([
        p('sections'),
        ui('tabAdd'),
        p('style'),
        p('ai'),
        p('barPublish'),
      ]);
      await expect(page.getByRole('tablist')).toHaveCount(0);
      await expect
        .poll(() => overflow(page))
        .toEqual({ page: 0, canvas: 0, sheet: 0, sheetBody: 0 });
      expect(
        await smallTargets(page, 'header[aria-label="Site bar"], nav[aria-label="Editor tools"]'),
      ).toEqual([]);
      const frame = await page.getByTestId('frame').boundingBox();
      const room = await page.getByTestId('canvas').evaluate((node) => node.clientWidth);
      expect(Math.round(frame?.width ?? 0)).toBe(room);
      expect(room).toBeGreaterThan(size.width - 24);
      const covered = await bar(page)
        .getByRole('button')
        .first()
        .evaluate((button) => {
          const box = button.getBoundingClientRect();
          const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return !button.contains(top);
        });
      expect(covered).toBe(false);
    }
  });

  for (const size of SIZES) {
    test(`every sheet fits ${String(size.width)}x${String(size.height)}, with 44 px targets`, async () => {
      await page.setViewportSize(size);
      for (const sheet of SHEETS) {
        await bar(page).getByRole('button', { name: sheet.button, exact: true }).click();
        const open = dialog(page, sheet.dialog);
        await expect(open).toBeVisible();
        await expect(open).toBeFocused();
        await expect(page.locator('[inert]').first()).toBeAttached();
        await expect
          .poll(() => overflow(page))
          .toEqual({ page: 0, canvas: 0, sheet: 0, sheetBody: 0 });
        expect(await smallTargets(page, '[role="dialog"]:not([hidden])')).toEqual([]);
        const room = await open.boundingBox();
        expect(room?.y).toBeGreaterThanOrEqual(0);
        expect((room?.y ?? 0) + (room?.height ?? 0)).toBeLessThanOrEqual(size.height + 1);
        await page.keyboard.press('Escape');
        await expect(open).toBeHidden();
        await expect(
          bar(page).getByRole('button', { name: sheet.button, exact: true }),
        ).toBeFocused();
      }
    });
  }

  test('the back button closes a sheet without leaving the editor', async () => {
    await page.setViewportSize(SIZES[0]);
    const editor = page.url().split('#')[0];
    await bar(page)
      .getByRole('button', { name: p('style'), exact: true })
      .click();
    await expect(dialog(page, p('style'))).toBeVisible();
    expect(page.url()).toBe(`${editor ?? ''}#sheet`);
    await page.goBack();
    await expect(dialog(page, p('style'))).toBeHidden();
    expect(page.url()).toBe(editor);
    await expect(page.getByTestId('frame')).toBeVisible();

    await bar(page)
      .getByRole('button', { name: p('style'), exact: true })
      .click();
    await dialog(page, p('style'))
      .getByRole('button', { name: p('close') })
      .click();
    await expect(dialog(page, p('style'))).toBeHidden();
    expect(page.url()).toBe(editor);
  });

  test('a swipe down on the handle closes a sheet', async () => {
    await page.setViewportSize(SIZES[0]);
    await bar(page)
      .getByRole('button', { name: p('sections'), exact: true })
      .click();
    const open = dialog(page, p('sections'));
    await expect(open).toBeVisible();
    const handle = await open.getByTitle(p('handle')).boundingBox();
    const from = { x: (handle?.x ?? 0) + 20, y: (handle?.y ?? 0) + 4 };
    await fingerDrag(page, from, { x: from.x, y: from.y + 220 });
    await expect(open).toBeHidden();
  });

  test('the focused field stays above the on-screen keyboard', async () => {
    await page.setViewportSize(SIZES[0]);
    await bar(page)
      .getByRole('button', { name: p('ai'), exact: true })
      .click();
    const open = dialog(page, p('ai'));
    const field = open.getByRole('textbox').first();
    await field.focus();
    await page.evaluate(() => {
      const viewport = window.visualViewport;
      if (!viewport) throw new Error('no visual viewport');
      Object.defineProperty(viewport, 'height', { configurable: true, get: () => 420 });
      viewport.dispatchEvent(new Event('resize'));
    });
    await expect
      .poll(async () => {
        const sheet = await open.boundingBox();
        const typed = await field.boundingBox();
        return (
          (sheet?.y ?? 0) + (sheet?.height ?? 0) <= 421 &&
          (typed?.y ?? 0) >= 0 &&
          (typed?.y ?? 0) + (typed?.height ?? 0) <= 421
        );
      })
      .toBe(true);
    await page.keyboard.press('Escape');
  });

  test('preview shows the page at three widths, then goes back to editing', async () => {
    await page.setViewportSize(SIZES[0]);
    const top = page.getByRole('banner', { name: p('topLabel') });
    await top.getByRole('button', { name: p('preview'), exact: true }).click();
    const frame = page.getByTestId('preview-frame');
    await expect(frame).toBeVisible();
    for (const device of [ui('deviceTablet'), ui('deviceDesktop'), ui('devicePhone')]) {
      await page.locator('label').filter({ hasText: device }).click();
      await expect.poll(() => overflow(page)).toMatchObject({ page: 0 });
      const box = await frame.boundingBox();
      expect(box?.width ?? 0).toBeLessThanOrEqual(390 + 1);
    }
    await page.getByRole('button', { name: p('editing') }).click();
    await expect(page.getByTestId('frame')).toBeVisible();
  });

  test('publishing from the sheet works and says so', async () => {
    await page.setViewportSize(SIZES[0]);
    await bar(page)
      .getByRole('button', { name: p('barPublish'), exact: true })
      .click();
    const open = dialog(page, ui('publish'));
    await open.getByRole('button', { name: ui('publish'), exact: true }).click();
    await expect(open.getByText(ui('publishedStatus'), { exact: true })).toBeVisible();
  });
}
