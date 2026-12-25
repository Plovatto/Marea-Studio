import { apps, createTranslator, phone, studio } from '@marea/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { exhaustAiCredits } from './panel-seed.ts';
import { STUDIO, ui } from './studio.ts';

const phoneText = createTranslator(phone);
const p = (key: Parameters<typeof phoneText>[1]) => phoneText('en', key);
const appsLabel = createTranslator(apps)('en', 'tabLabel');
const pd = (key: Parameters<typeof phoneText>[1]) => phoneText('de', key);
const sd = createTranslator(studio);

const SIZES = [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
  { width: 768, height: 1024 },
] as const;

const bar = (page: Page) => page.getByRole('navigation', { name: p('barLabel') });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const top = (page: Page) => page.getByRole('banner', { name: p('topLabel') });
const tool = (name: string) => (page: Page) => bar(page).getByRole('button', { name, exact: true });
const more = (page: Page) => top(page).getByRole('button', { name: p('more'), exact: true });
const settings = (page: Page) => page.getByRole('button', { name: p('settings'), exact: true });

interface SheetCase {
  dialog: string;
  opener: (page: Page) => Locator;
  open: (page: Page) => Promise<void>;
}

const viewOf = (page: Page, name: string, view: string) =>
  dialog(page, name).locator('label').filter({ hasText: view }).first().click();

const sheetOf = (name: string, opener: SheetCase['opener'], view?: string): SheetCase => ({
  dialog: name,
  opener,
  open: async (page) => {
    await opener(page).click();
    if (view) await viewOf(page, name, view);
  },
});

const SHEETS: readonly SheetCase[] = [
  sheetOf(p('sections'), tool(p('sections'))),
  sheetOf(ui('tabAdd'), tool(ui('tabAdd')), p('addElements')),
  sheetOf(ui('tabAdd'), tool(ui('tabAdd')), appsLabel),
  sheetOf(p('style'), tool(p('style'))),
  sheetOf(p('ai'), tool(p('ai'))),
  sheetOf(ui('publish'), tool(p('barPublish'))),
  sheetOf(p('menu'), more),
];

const NEEDS_SELECTION = [
  {
    name: 'a section',
    select: async (page: Page) => {
      await tool(p('sections'))(page).click();
      await dialog(page, p('sections'))
        .getByRole('listitem')
        .first()
        .getByRole('button')
        .first()
        .click();
    },
  },
  {
    name: 'the top menu',
    select: async (page: Page) => {
      await tool(p('sections'))(page).click();
      await dialog(page, p('sections'))
        .getByRole('button', { name: ui('navTitle') })
        .click();
    },
  },
  {
    name: 'a free element',
    select: async (page: Page) => {
      await tool(ui('tabAdd'))(page).click();
      await viewOf(page, ui('tabAdd'), p('addElements'));
      await dialog(page, ui('tabAdd')).getByTitle(ui('freeAddHint')).first().click();
    },
  },
] as const;

const overflow = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    const wide = (element: Element | null) =>
      element ? element.scrollWidth - element.clientWidth : 0;
    const visible = document.querySelector('[data-sheet]:not([hidden]) [role="dialog"]');
    return {
      page: root.scrollWidth - root.clientWidth,
      canvas: wide(document.querySelector('[data-testid="canvas"]')),
      sheet: wide(visible),
      sheetBody: wide(visible?.querySelector('.overflow-y-auto') ?? null),
    };
  });

const unreachableSwitches = (page: Page, selector: string) =>
  page.evaluate((scope) => {
    const found: string[] = [];
    for (const root of Array.from(document.querySelectorAll(scope))) {
      for (const element of Array.from(root.querySelectorAll('[role="switch"], [data-reach]'))) {
        element.scrollIntoView({ block: 'center' });
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const missed = [
          [-21, 0],
          [21, 0],
          [0, -21],
          [0, 21],
        ].some(([dx = 0, dy = 0]) => {
          const hit = document.elementFromPoint(
            box.x + box.width / 2 + dx,
            box.y + box.height / 2 + dy,
          );
          return !hit || !element.contains(hit);
        });
        if (missed) found.push(element.outerHTML.slice(0, 60));
      }
    }
    return found;
  }, selector);

const smallInputs = (page: Page, selector: string) =>
  page.evaluate((scope) => {
    const found: string[] = [];
    const nameOf = (element: Element) =>
      `${element.tagName.toLowerCase()} ${element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 24)}`;
    for (const root of Array.from(document.querySelectorAll(scope))) {
      const inputs = root.querySelectorAll(
        'input[type="checkbox"], input[type="radio"], input[type="range"], input[type="file"], input[type="color"]',
      );
      for (const input of Array.from(inputs)) {
        const wrapper = input instanceof HTMLInputElement ? input.labels?.[0] : undefined;
        const target = wrapper?.contains(input) ? wrapper : input;
        const box = target.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        if (box.height < 43.5 || box.width < 43.5) {
          found.push(
            `${nameOf(target)} ${String(Math.round(box.width))}x${String(Math.round(box.height))}`,
          );
        }
      }
    }
    return found;
  }, selector);

const unreachable = async (page: Page, selector: string) => [
  ...(await unreachableSwitches(page, selector)),
  ...(await smallInputs(page, selector)),
];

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

  const measure = async (size: (typeof SIZES)[number], scope: string) => {
    await expect.poll(() => overflow(page)).toEqual({ page: 0, canvas: 0, sheet: 0, sheetBody: 0 });
    expect(await smallTargets(page, scope)).toEqual([]);
    expect(await unreachable(page, scope)).toEqual([]);
    const room = await page.locator('[data-sheet]:not([hidden]) [role="dialog"]').boundingBox();
    expect(room?.y).toBeGreaterThanOrEqual(0);
    expect((room?.y ?? 0) + (room?.height ?? 0)).toBeLessThanOrEqual(size.height + 1);
  };

  for (const size of SIZES) {
    test(`every sheet fits ${String(size.width)}x${String(size.height)}, with 44 px targets`, async () => {
      await page.setViewportSize(size);
      for (const sheet of SHEETS) {
        await sheet.open(page);
        const open = dialog(page, sheet.dialog);
        await expect(open).toBeVisible();
        await expect
          .poll(() => open.evaluate((el) => el.contains(document.activeElement)))
          .toBe(true);
        await expect(page.locator('[inert]').first()).toBeAttached();
        await measure(size, '[data-sheet]:not([hidden]) [role="dialog"]');
        await page.keyboard.press('Escape');
        await expect(open).toBeHidden();
        await expect(sheet.opener(page)).toBeFocused();
      }
    });

    test(`the settings sheets fit ${String(size.width)}x${String(size.height)}, with 44 px targets`, async () => {
      await reopen();
      await page.setViewportSize(size);
      for (const selection of NEEDS_SELECTION) {
        await selection.select(page);
        if ((await page.locator('[data-sheet]:not([hidden]) [role="dialog"]').count()) > 0) {
          await page.keyboard.press('Escape');
        }
        await settings(page).click();
        const open = dialog(page, p('settings'));
        await expect(open).toBeVisible();
        await expect(open.locator('aside[data-inspector]')).toBeAttached();
        await measure(size, '[data-sheet]:not([hidden]) [role="dialog"]');
        await page.keyboard.press('Escape');
        await expect(open).toBeHidden();
      }
    });
  }

  test('Tab and Shift+Tab never leave an open sheet', async () => {
    await page.setViewportSize(SIZES[0]);
    const trapped = [p('sections'), p('style'), ui('publish')];
    for (const sheet of SHEETS.filter((entry) => trapped.includes(entry.dialog))) {
      await sheet.open(page);
      const open = dialog(page, sheet.dialog);
      const inside = () => open.evaluate((node) => node.contains(document.activeElement));
      for (let press = 0; press < 70; press += 1) {
        await page.keyboard.press('Tab');
        expect(await inside()).toBe(true);
      }
      for (let press = 0; press < 6; press += 1) {
        await page.keyboard.press('Shift+Tab');
        expect(await inside()).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(open).toBeHidden();
    }
  });

  test('closing a sheet needs no router data and keeps edits made offline', async () => {
    await page.setViewportSize(SIZES[0]);
    const editor = page.url().split('#')[0];
    const requests: string[] = [];
    const watch = (request: { url: () => string }) => {
      if (request.url().includes('.data')) requests.push(request.url());
    };
    page.on('request', watch);
    await page.context().setOffline(true);
    await tool(p('sections'))(page).click();
    const open = dialog(page, p('sections'));
    await open
      .getByRole('button', { name: ui('hideSection'), exact: true })
      .first()
      .click();
    await page.goBack();
    await expect(open).toBeHidden();
    await expect(page.getByTestId('frame')).toBeVisible();
    await tool(p('sections'))(page).click();
    await expect(
      open.getByRole('button', { name: ui('showSection'), exact: true }).first(),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(open).toBeHidden();
    await tool(p('style'))(page).click();
    await dialog(page, p('style'))
      .getByRole('button', { name: p('close') })
      .click();
    await expect.poll(() => page.url()).toBe(editor);
    await page.context().setOffline(false);
    await tool(p('sections'))(page).click();
    await open
      .getByRole('button', { name: ui('showSection'), exact: true })
      .first()
      .click();
    await page.keyboard.press('Escape');
    page.off('request', watch);
    expect(requests).toEqual([]);
  });

  test('the back button closes a sheet without leaving the editor', async () => {
    await page.setViewportSize(SIZES[0]);
    const editor = page.url().split('#')[0];
    await tool(p('style'))(page).click();
    await expect(dialog(page, p('style'))).toBeVisible();
    await expect.poll(() => page.url()).toBe(`${editor ?? ''}#sheet`);
    await page.goBack();
    await expect(dialog(page, p('style'))).toBeHidden();
    await expect.poll(() => page.url()).toBe(editor);
    await expect(page.getByTestId('frame')).toBeVisible();

    await tool(p('style'))(page).click();
    await dialog(page, p('style'))
      .getByRole('button', { name: p('close') })
      .click();
    await expect(dialog(page, p('style'))).toBeHidden();
    await expect.poll(() => page.url()).toBe(editor);

    await tool(p('style'))(page).click();
    await page.keyboard.press('Escape');
    await tool(p('ai'))(page).click();
    await expect(dialog(page, p('ai'))).toBeVisible();
    await expect.poll(() => page.url()).toBe(`${editor ?? ''}#sheet`);
    await page.keyboard.press('Escape');
    await expect(dialog(page, p('ai'))).toBeHidden();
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
    await top(page)
      .getByRole('button', { name: p('preview'), exact: true })
      .click();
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

  test('in German at 320 px nothing overflows with the AI quota used up and both confirmations open', async () => {
    exhaustAiCredits('e2e-item-drag-');
    const saved = await page.request.post(`${STUDIO}/idioma`, {
      form: { locale: 'de' },
      headers: { origin: STUDIO },
    });
    expect(saved.ok()).toBe(true);
    await reopen();
    await page.setViewportSize({ width: 320, height: 640 });
    const bars = `header[aria-label="${pd('topLabel')}"], nav[aria-label="${pd('barLabel')}"]`;
    await expect(page.locator(`nav[aria-label="${pd('barLabel')}"] button`)).toHaveCount(5);
    await expect.poll(() => overflow(page)).toEqual({ page: 0, canvas: 0, sheet: 0, sheetBody: 0 });
    expect(await smallTargets(page, bars)).toEqual([]);

    await page
      .getByRole('banner', { name: pd('topLabel') })
      .getByRole('button', { name: pd('more'), exact: true })
      .click();
    const menu = page.getByRole('dialog', { name: pd('menu'), exact: true });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link').first()).toBeVisible();
    await measure(SIZES[1], '[data-sheet]:not([hidden]) [role="dialog"]');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await page
      .locator(`nav[aria-label="${pd('barLabel')}"] button`)
      .last()
      .click();
    const publish = page.getByRole('dialog', { name: sd('de', 'publish'), exact: true });
    await publish.getByRole('button', { name: sd('de', 'unpublish'), exact: true }).click();
    await publish.getByRole('button', { name: sd('de', 'deleteSite'), exact: true }).click();
    await measure(SIZES[1], '[data-sheet]:not([hidden]) [role="dialog"]');
    await page.keyboard.press('Escape');
    await expect(publish).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(publish).toBeHidden();
    await page.request.post(`${STUDIO}/idioma`, {
      form: { locale: 'en' },
      headers: { origin: STUDIO },
    });
  });
}
