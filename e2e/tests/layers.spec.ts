import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { createSite, signIn, STUDIO, ui } from '../support/studio.ts';

interface Draft {
  sections: { id: string; offsets: Record<string, unknown> }[];
}

const example = JSON.parse(
  readFileSync(new URL('../../packages/schema/examples/basic-site.json', import.meta.url), 'utf8'),
) as Draft;

const LAYERS = [-10, -1, 0, 3, 10];

const HERO = 'hero000001';
const BENEFITS = 'benefits01';
const PRICING = 'pricing0001';
const FAQ = 'faq0000001';
const CARD = 'item000001';
const TILT = 'tiltsec001';
const TILT_CARD = 'tilt000001';
const PLAN = 'plan000001';
const QUESTION = 'ques000001';

const TARGETS = {
  card: `#${BENEFITS} .mb-card`,
  planCta: `#${PRICING} [data-moved] a`,
  faqSummary: `#${FAQ} [data-moved] summary`,
  heroButton: `#${HERO} .mb-actions a`,
};

const revs = new Map<string, number>();

function draftWith(offsets: Record<string, Record<string, unknown>>) {
  return {
    ...example,
    sections: example.sections.map((section) => ({
      ...section,
      offsets: offsets[section.id] ?? {},
    })),
  };
}

async function seed(page: Page, siteId: string, offsets: Record<string, Record<string, unknown>>) {
  let rev = revs.get(siteId) ?? 1;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await page.request.post(`${STUDIO}/editar/${siteId}/rascunho`, {
      data: { rev, site: draftWith(offsets) },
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

const heroLayer = (layer: number) => ({
  [HERO]: { botoes: { x: 1, y: 0, layer } },
  [BENEFITS]: { [CARD]: { x: 1, y: 0, layer } },
  [PRICING]: { [PLAN]: { x: 1, y: 0, layer } },
  [FAQ]: { [QUESTION]: { x: 1, y: 0, layer } },
});

const takesTheClick = (page: Page, selector: string) =>
  page.evaluate((query) => {
    const target = document.querySelector(query);
    if (!target) return 'missing';
    target.scrollIntoView({ block: 'center' });
    const box = target.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit !== null && target.contains(hit) ? 'target' : (hit?.className ?? 'nothing');
  }, selector);

test('every layer keeps cards, buttons and questions clickable and ordered in the editor', async ({
  page,
}) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-layers-${run}@example.com`);
  await createSite(page, 'Layers', `e2e-layers-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  const siteId = /\/editar\/([^/?#]+)/.exec(page.url())?.[1] ?? '';
  expect(siteId).not.toBe('');

  for (const layer of LAYERS) {
    await seed(page, siteId, heroLayer(layer));
    await page.reload();
    await expect(page.locator(`#${BENEFITS} [data-moved]`).first()).toBeVisible();
    for (const [name, selector] of Object.entries(TARGETS)) {
      expect(await takesTheClick(page, selector), `${name} at layer ${String(layer)}`).toBe(
        'target',
      );
    }
  }
});

const cardLefts = (page: Page) =>
  page.evaluate(
    (section) =>
      Array.from(document.querySelectorAll(`#${section} .mb-card`)).map(
        (card) => card.getBoundingClientRect().left,
      ),
    TILT,
  );

const cardAt = (page: Page, probe: number) =>
  page.evaluate(
    ([section, left]) => {
      const cards = Array.from(document.querySelectorAll(`#${String(section)} .mb-card`));
      cards[1]?.scrollIntoView({ block: 'center' });
      const second = cards[1]?.getBoundingClientRect();
      if (!second) return -1;
      const hit = document.elementFromPoint(
        second.left + Number(left),
        second.top + second.height / 2,
      );
      return cards.findIndex((card) => hit !== null && card.contains(hit));
    },
    [TILT, probe],
  );

test('a lower layer goes under the card it overlaps and a higher one over it', async ({ page }) => {
  const run = Date.now().toString(36);

  await signIn(page, `e2e-layers-order-${run}@example.com`);
  await createSite(page, 'Layers order', `e2e-layers-order-${run}`);
  await page.getByRole('link', { name: ui('editSite'), exact: true }).click();
  await expect(page.getByTestId('frame')).toBeVisible();
  const siteId = /\/editar\/([^/?#]+)/.exec(page.url())?.[1] ?? '';

  const place = async (x: number, layer: number) => {
    await seed(page, siteId, { [TILT]: { [TILT_CARD]: { x, y: 0, layer } } });
    await page.reload();
    await expect(page.locator(`#${TILT} [data-moved]`)).toBeVisible();
  };

  await place(0, 1);
  const [resting, next] = await cardLefts(page);
  await place(100, 1);
  const [pushed] = await cardLefts(page);
  if (resting === undefined || next === undefined || pushed === undefined) {
    throw new Error('cards not drawn');
  }
  const across = Math.round(((next - resting) * 100) / (pushed - resting));

  for (const [layer, top] of [
    [3, 0],
    [10, 0],
    [-1, 1],
    [-10, 1],
  ] as const) {
    await place(across, layer);
    expect(await cardAt(page, 12), `layer ${String(layer)}`).toBe(top);
  }
});
