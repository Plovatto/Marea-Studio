import { createTranslator, templates } from '@marea/i18n';
import { expect, test, type Page } from '@playwright/test';
import { createSite, signIn, ui } from '../support/studio.ts';

const templateText = createTranslator(templates);

const WIDTHS = [1024, 1280, 1366, 1440, 1536];

interface Box {
  name: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

async function openEditor(page: Page, label: string) {
  const run = Date.now().toString(36);
  await signIn(page, `e2e-${label}-${run}@example.com`);
  await createSite(page, 'Layout', `e2e-${label}-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
}

const bar = (page: Page) => page.locator('header').first();

const headerBoxes = (page: Page) =>
  bar(page).evaluate((header) => {
    const labelOf = (element: HTMLElement) => {
      const text = element.textContent.trim();
      return text === '' ? (element.getAttribute('aria-label') ?? element.tagName) : text;
    };
    const boxes = Array.from(
      header.querySelectorAll<HTMLElement>('a, button, h1, label, [role="status"]'),
    )
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width > 0 && rect.height > 0)
      .map(({ element, rect }) => ({
        name: labelOf(element),
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        element,
      }));
    return boxes.map(({ element, ...box }, index) => ({
      ...box,
      nested: boxes.flatMap((other, at) =>
        at !== index && (element.contains(other.element) || other.element.contains(element))
          ? [at]
          : [],
      ),
    }));
  });

function overlaps(boxes: readonly (Box & { nested: number[] })[]) {
  return boxes.flatMap((a, i) =>
    boxes.flatMap((b, j) =>
      j > i &&
      !a.nested.includes(j) &&
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        ? [`${a.name} / ${b.name}`]
        : [],
    ),
  );
}

test('the editor top bar never overlaps, never leaves the window and never splits the switcher', async ({
  page,
}) => {
  await openEditor(page, 'bar');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole('button', { name: ui('publish'), exact: true })).toBeVisible();
    const boxes = await headerBoxes(page);

    expect(overlaps(boxes), `overlaps at ${String(width)}`).toEqual([]);
    for (const box of boxes) {
      expect(box.left, `${box.name} left at ${String(width)}`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.name} right at ${String(width)}`).toBeLessThanOrEqual(width);
    }
    const title = boxes.find((box) => box.name === 'Layout');
    expect(title ? title.right - title.left : 0, `site name at ${String(width)}`).toBeGreaterThan(
      40,
    );
    const options = [ui('deviceDesktop'), ui('deviceTablet'), ui('devicePhone')].map((name) =>
      boxes.find((box) => box.name.startsWith(name)),
    );
    const tops = options.map((box) => box?.top ?? -1);
    expect(Math.max(...tops) - Math.min(...tops), `switcher at ${String(width)}`).toBeLessThan(1);
    expect(tops[0]).toBeGreaterThan(0);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways).toBe(0);
  }
});

test('the animation tab does not make the page scroll', async ({ page }) => {
  await openEditor(page, 'anim');
  await page.getByRole('button', { name: templateText('en', 'heroName'), exact: true }).click();
  await page.getByRole('tab', { name: ui('sectionTabAnimation'), exact: true }).click();

  for (const width of [1024, 1280]) {
    await page.setViewportSize({ width, height: 686 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
      .toBeLessThanOrEqual(0);
  }
});

test('the floating contact dock sits at the bottom edge of the preview at any zoom', async ({
  page,
}) => {
  await openEditor(page, 'dock');

  for (const [width, device] of [
    [1440, ui('devicePhone')],
    [1024, ui('deviceTablet')],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await bar(page).locator('label').filter({ hasText: device }).first().click();
    const gap = await page.getByTestId('canvas').evaluate((canvas) => {
      const site = canvas.querySelector('.mb-site');
      const dock = document.createElement('div');
      dock.className = 'mb-dock';
      dock.style.height = '40px';
      site?.append(dock);
      canvas.scrollTop = 0;
      const gap = canvas.getBoundingClientRect().bottom - dock.getBoundingClientRect().bottom;
      dock.remove();
      return gap;
    });

    expect(Math.abs(gap), `dock gap at ${String(width)}`).toBeLessThan(3);
  }
});
