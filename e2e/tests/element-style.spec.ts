import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { worstContrast } from '../support/contrast.ts';
import { saveDraft } from '../support/draft.ts';
import { openEditor, publishSite } from '../support/studio.ts';

interface Draft {
  theme: Record<string, unknown>;
  customStyles: { cards: unknown[] };
  sections: { id: string; style?: unknown }[];
}

const example = JSON.parse(
  readFileSync(new URL('../../packages/schema/examples/basic-site.json', import.meta.url), 'utf8'),
) as Draft;

const HERO = 'hero000001';
const BENEFITS = 'benefits01';
const PRICING = 'pricing0001';
const STEPS = 'steps00001';
const TILT = 'tiltsec001';
const OWN_CARD = 'ownstyle01';
const THROTTLE = 4;
const THROTTLED_BOUND_MS = 30_000;
const DRAWN_LIMIT_MS = 60_000;
const TEXT_CONTRAST = 4.5;
const NARROW_WIDTHS = [320, 390, 700, 768, 1361, 1440];

const STRICT_STYLES =
  "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'report-sample'; connect-src 'self' ws: wss: http://localhost:*; img-src 'self' data: blob: http://localhost:*; font-src 'self' data:; frame-src 'self'; worker-src 'self' blob:; base-uri 'none'";

const stops = [
  { color: '#FF9A3C', position: 0 },
  { color: '#3CC8FF', position: 100 },
];

const glass = { blur: 12, saturation: 160, tint: '#FFFFFF', opacity: 35, highlight: false };

const solid = (color: string) => ({ type: 'solid', color });

const sectionStyle = (id: string) => {
  const base = {
    background: { background: [{ type: 'linear', angle: 135, stops }], opacity: 40 },
    card: {
      border: { width: 4, style: 'dashed', color: '#0000FF' },
      radius: { topLeft: 24, topRight: 24, bottomRight: 24, bottomLeft: 24 },
      shadows: [{ x: 0, y: 8, blur: 8, spread: 0, color: 'rgba(0, 0, 0, 0.25)', inset: false }],
      background: [solid('#00FF00')],
    },
  };
  if (id === HERO) {
    return {
      ...base,
      title: { glass, animation: { preset: 'float', duration: 4000 } },
      button: { transform: { scale: 96, translateX: 0, translateY: 0 } },
    };
  }
  return { ...base, title: { transform: { scale: 96, translateX: 0, translateY: 0 } } };
};

const withStyles = (style: (id: string) => unknown, extra: object = {}) => ({
  ...example,
  ...extra,
  sections: example.sections.map((section) => ({ ...section, style: style(section.id) })),
});

const styledDraft = () =>
  withStyles(sectionStyle, {
    theme: { ...example.theme, customCard: OWN_CARD },
    customStyles: {
      ...example.customStyles,
      cards: [
        { id: OWN_CARD, name: 'Own card', fill: '#FF0000', border: { width: 1, color: '#FF0000' } },
      ],
    },
  });

const blackToWhite = {
  type: 'linear',
  angle: 90,
  stops: [
    { color: '#000000', position: 0 },
    { color: '#FFFFFF', position: 100 },
  ],
};

const farText = { scale: 100, translateX: 24, translateY: 16 };

const farCard = { scale: 100, translateX: 24, translateY: 24 };

function measuredStyle(id: string) {
  if (id === BENEFITS) {
    return {
      card: { background: [solid('#000000')], glass: { ...glass, opacity: 90 } },
    };
  }
  if (id === PRICING) {
    return { section: { background: [solid('#0B0B10')] }, button: { transform: farText } };
  }
  if (id === STEPS) return { section: { background: [blackToWhite] } };
  if (id === TILT) return { card: { transform: farCard } };
  if (id === HERO) return { title: { transform: farText }, button: { transform: farText } };
  return undefined;
}

interface Violation {
  directive: string;
  blocked: string;
  sample: string;
}

const watchViolations = (page: Page) =>
  page.addInitScript(() => {
    const seen: Violation[] = [];
    Object.assign(window, { __violations: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        sample: event.sample,
      });
    });
  });

const strictStyles = (page: Page, real: string[]) =>
  page.context().route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') {
      await route.fallback();
      return;
    }
    const response = await route.fetch();
    real.push(response.headers()['content-security-policy'] ?? '');
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': STRICT_STYLES },
    });
  });

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { __violations: Violation[] }).__violations);

const OURS = ['[id=', 'mb-style-', 'backdrop-filter', 'mix-blend-mode', 'linear-gradient(135deg'];

const isOurs = (entry: Violation) => OURS.some((marker) => entry.sample.includes(marker));

async function expectNoStyleViolation(page: Page) {
  expect((await violations(page)).filter(isOurs)).toEqual([]);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<i style="color: red"></i>');
  });
  await expect
    .poll(async () => (await violations(page)).some((entry) => entry.sample === 'color: red'))
    .toBe(true);
  expect((await violations(page)).filter(isOurs)).toEqual([]);
}

const computed = (page: Page, selector: string, pseudo?: string) =>
  page.evaluate(
    ([query, element]) => {
      const target = document.querySelector(query);
      if (!target) return null;
      const style = getComputedStyle(target, element ?? null);
      return {
        backdrop: style.backdropFilter,
        animation: style.animationName,
        borderStyle: style.borderTopStyle,
        borderWidth: style.borderTopWidth,
        borderColor: style.borderTopColor,
        radius: style.borderTopLeftRadius,
        shadow: style.boxShadow,
        image: style.backgroundImage,
        zIndex: style.zIndex,
        pointer: style.pointerEvents,
        transform: style.transform,
        opacity: style.opacity,
        attribute: target.getAttribute('style'),
      };
    },
    [selector, pseudo ?? null] as const,
  );

const adoptedRules = (page: Page) =>
  page.evaluate(() =>
    document.adoptedStyleSheets.flatMap((sheet) =>
      Array.from(sheet.cssRules, (rule) => rule.cssText),
    ),
  );

async function expectStyled(page: Page, exact: boolean) {
  const title = await computed(page, `#${HERO} .mb-title`);
  expect(title?.backdrop).toContain('blur(12px)');
  expect(title?.animation).toBe('mb-style-float');
  expect(title?.attribute ?? '').not.toContain('backdrop');
  const card = await computed(page, `#${BENEFITS} .mb-card`);
  expect(card?.borderStyle).toBe('dashed');
  expect(card?.borderColor).toBe('rgb(0, 0, 255)');
  expect(card?.shadow).not.toBe('none');
  expect(card?.image).toContain('linear-gradient');
  if (exact) expect(card).toMatchObject({ borderWidth: '4px', radius: '24px' });
  else expect(Number.parseFloat(card?.borderWidth ?? '0')).toBeGreaterThan(0);
  const overlay = await computed(page, `#${HERO}`, '::after');
  expect(overlay).toMatchObject({ zIndex: '1', pointer: 'none', opacity: '0.4' });
  expect(overlay?.image).toContain('linear-gradient(135deg');
  const button = await computed(page, `#${HERO} .mb-button`);
  expect(button?.transform).not.toBe('none');
  const rules = await adoptedRules(page);
  expect(rules.filter((text) => text.includes(`[id="${HERO}"]`)).length).toBeGreaterThan(3);
}

interface Drawn {
  sections: number;
  sheets: number;
  rules: number;
  ready: boolean;
  waited: number;
}

const measureDrawn = (expected: number) => {
  const sections = document.querySelectorAll('.mb-section').length;
  const sheets = document.adoptedStyleSheets.length;
  const rules = document.adoptedStyleSheets.reduce((sum, sheet) => sum + sheet.cssRules.length, 0);
  return { sections, sheets, rules, ready: sections >= expected && rules > 0 };
};

async function drawnState(page: Page, expected: number, started: number): Promise<Drawn> {
  await expect
    .poll(() => page.evaluate(measureDrawn, expected), { timeout: DRAWN_LIMIT_MS })
    .toMatchObject({ ready: true })
    .catch(() => undefined);
  return { ...(await page.evaluate(measureDrawn, expected)), waited: Date.now() - started };
}

const insideMargin = ([query, frame]: readonly [string, string]) => {
  const box = document.querySelector(query)?.getBoundingClientRect();
  const section = document.querySelector(frame)?.getBoundingClientRect();
  if (!box || !section) return Number.NEGATIVE_INFINITY;
  return Math.min(box.left - section.left, section.right - box.right);
};

const coversText = ([query, frame]: readonly [string, string]) => {
  const box = document.querySelector(query);
  const section = document.querySelector(frame);
  if (!box || !section) return Number.POSITIVE_INFINITY;
  const mine = box.getBoundingClientRect();
  const others = [
    ...section.querySelectorAll(
      '.mb-eyebrow, .mb-title, .mb-lead, .mb-item-title, .mb-item-text, .mb-button',
    ),
  ].filter((other) => other !== box && !box.contains(other) && !other.contains(box));
  return others.filter((other) => {
    const rect = other.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      mine.left < rect.right - 1 &&
      mine.right > rect.left + 1 &&
      mine.top < rect.bottom - 1 &&
      mine.bottom > rect.top + 1
    );
  }).length;
};

test('a styled page draws in the editor and on the published page under a strict style policy', async ({
  page,
}) => {
  const { siteId, slug } = await openEditor(page, 'style', 'Element style');
  const real: string[] = [];

  await watchViolations(page);
  await strictStyles(page, real);
  const messages: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) messages.push(message.text());
  });

  await saveDraft(page, siteId, styledDraft());
  await page.reload();
  await expect(page.locator(`#${HERO} .mb-title`)).toBeVisible();
  await expectStyled(page, false);
  await expectNoStyleViolation(page);
  expect(messages.filter((text) => text.includes('[id='))).toEqual([]);

  const address = await publishSite(page, slug);
  const response = await page.goto(address);
  expect(response?.status()).toBe(200);
  expect(response?.headers()['content-security-policy']).toBe(STRICT_STYLES);
  expect(real.length).toBeGreaterThan(1);
  for (const header of real) expect(header).toContain("style-src 'self'");
  await expect(page.locator(`#${HERO} .mb-title`)).toBeVisible();
  await expectStyled(page, true);
  await expectNoStyleViolation(page);
  const drawnSections = await page.locator('.mb-section').count();
  expect(drawnSections).toBeGreaterThan(1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect((await computed(page, `#${HERO} .mb-title`))?.animation).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect((await computed(page, `#${HERO} .mb-title`))?.animation).toBe('mb-style-float');

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  const understood = await page.evaluate(
    () => matchMedia('(prefers-reduced-transparency: reduce)').matches,
  );
  const reduced = await computed(page, `#${HERO} .mb-title`);
  if (understood) expect(reduced?.backdrop).toBe('none');
  else expect(reduced?.backdrop).toContain('blur(12px)');
  test.info().annotations.push({
    type: 'reduced-transparency',
    description: understood ? 'emulated and checked' : 'not understood by this browser',
  });
  const rules = await adoptedRules(page);
  expect(rules.some((text) => text.includes('prefers-reduced-transparency'))).toBe(true);
  expect(rules.some((text) => text.includes('prefers-reduced-motion'))).toBe(true);
  await cdp.send('Emulation.setEmulatedMedia', { features: [] });

  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  const started = Date.now();
  await page.goto(address);
  const drawn = await drawnState(page, drawnSections, started);
  expect(drawn, JSON.stringify(drawn)).toMatchObject({ ready: true });
  const elapsed = Date.now() - started;
  test.info().annotations.push({ type: 'throttled-4x-ms', description: String(elapsed) });
  expect(elapsed).toBeLessThan(THROTTLED_BOUND_MS);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});

test('text keeps 4.5 to 1 on real pixels, and nothing pushes the page sideways from a phone to a wide screen', async ({
  page,
}) => {
  const { siteId, slug } = await openEditor(page, 'measure', 'Measured style');
  await saveDraft(page, siteId, withStyles(measuredStyle));
  await page.reload();
  await expect(page.locator(`#${STEPS} .mb-title`)).toBeVisible();
  const address = await publishSite(page, slug);
  await page.goto(address);
  await expect(page.locator(`#${STEPS} .mb-title`)).toBeVisible();
  await page.waitForFunction(() =>
    document.adoptedStyleSheets.some((sheet) => sheet.cssRules.length > 0),
  );

  const cases = [
    `#${BENEFITS} .mb-card .mb-item-title`,
    `#${PRICING} .mb-title`,
    `#${PRICING} .mb-card .mb-item-title`,
    `#${STEPS} .mb-title`,
  ];
  for (const selector of cases) {
    expect(await worstContrast(page, selector), selector).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  }

  for (const width of NARROW_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    const parts = [
      `#${HERO} .mb-title`,
      `#${HERO} .mb-button`,
      `#${PRICING} .mb-button`,
      `#${TILT} .mb-card`,
    ];
    for (const part of parts) {
      await expect
        .poll(
          () =>
            page.evaluate(insideMargin, [part, `#${part.slice(1).split(' ')[0] ?? ''}`] as const),
          {
            message: `${part} at ${String(width)} px`,
          },
        )
        .toBeGreaterThanOrEqual(-1);
      await expect
        .poll(
          () => page.evaluate(coversText, [part, `#${part.slice(1).split(' ')[0] ?? ''}`] as const),
          { message: `${part} covers text at ${String(width)} px` },
        )
        .toBe(0);
    }
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways, `${String(width)} px wide`).toBeLessThanOrEqual(0);
  }
});
