import {
  ANIMATION_PARTS,
  LIMITS,
  sectionSchema,
  siteSchema,
  STARTER_THEME,
  starterNav,
  type CustomStyleKind,
  type Site,
} from '@marea/schema';
import { expect } from 'vitest';
import {
  applyToolCall,
  runTools,
  type ApplyResult,
  type Section,
  type SectionType,
  type ToolContext,
  type ToolErrorCode,
} from '../src/index.ts';

const SITE_ID = 'site-one';
const OTHER_SITE_ID = 'site-two';
export const OWN_IMAGE = `sites/${SITE_ID}/img/abcdefghij01.webp`;
export const FOREIGN_IMAGE = `sites/${OTHER_SITE_ID}/img/abcdefghij01.webp`;
export const HERO = 'hero000001';
export const BENEFITS = 'benefits01';
export const PRICING = 'pricing0001';
export const FAQ = 'faq0000001';
export const CTA = 'cta0000001';
export const MISSING_ID = 'missing0001';

export const FLOWER = {
  tag: 'svg',
  attrs: { viewBox: '0 0 100 100' },
  children: [{ tag: 'circle', attrs: { cx: 50, cy: 50, r: 30, fill: 'accent' } }],
};

export const SECTION_TYPES = Object.keys(ANIMATION_PARTS) as SectionType[];

const titled = (index: number) => ({
  id: `item${String(index).padStart(8, '0')}`,
  title: `Title ${String(index)}`,
  text: `Text ${String(index)}`,
});

const plan = (index: number, highlighted = false) => ({
  id: `plan${String(index).padStart(8, '0')}`,
  name: `Plan ${String(index)}`,
  price: { type: 'amount', amount_minor: 1000 * index, currency: 'BRL' },
  period: 'month',
  features: ['Feature'],
  highlighted,
  button: { text: 'Choose' },
});

const FILLERS = {
  hero: { variant: 'centro', content: { title: 'Hello' }, items: [] },
  benefits: { variant: 'cards', content: { title: 'Why' }, items: [1, 2, 3].map(titled) },
  how_it_works: { variant: 'linha', content: {}, items: [1, 2].map(titled) },
  pricing: { variant: 'cards', content: {}, items: [plan(1), plan(2, true)] },
  faq: {
    variant: 'padrao',
    content: {},
    items: [1, 2].map((index) => ({
      id: `ask${String(index).padStart(8, '0')}`,
      question: `Question ${String(index)}`,
      answer: `Answer ${String(index)}`,
    })),
  },
  testimonials: {
    variant: 'cards',
    content: {},
    items: [{ id: 'testi00001', text: 'Great', author: 'Ana' }],
  },
  map: { variant: 'padrao', content: {}, items: [] },
  contact: {
    variant: 'padrao',
    content: { button: 'Send' },
    items: [{ id: 'field00001', label: 'Name', type: 'name', required: true }],
  },
  newsletter: {
    variant: 'padrao',
    content: { button: 'Sign me up', consent: 'I agree to receive e-mails.' },
    items: [],
  },
  booking: { variant: 'padrao', content: { button: 'Book' }, items: [] },
  cta: { variant: 'padrao', content: { button: 'Go' }, items: [] },
  tilt_cards: { variant: 'padrao', content: {}, items: [1, 2].map(titled) },
  card_stack: {
    variant: 'padrao',
    content: {},
    items: [{ id: 'quote00001', text: 'Great', author: 'Ana' }],
  },
  card_fan: { variant: 'padrao', content: {}, items: [1, 2].map(titled) },
  carousel: { variant: 'padrao', content: {}, items: [1, 2].map(titled) },
  scratch_card: { variant: 'padrao', content: { reveal: 'Prize' }, items: [] },
  prize_wheel: {
    variant: 'padrao',
    content: {},
    items: [1, 2].map((index) => ({ id: `prize${String(index).padStart(5, '0')}`, prize: 'Gift' })),
  },
  gravity_tags: {
    variant: 'padrao',
    content: {},
    items: [{ id: 'tag0000001', text: 'Tag' }],
  },
  before_after: {
    variant: 'padrao',
    content: { before: 'Before', after: 'After', position: 50 },
    items: [],
  },
  countdown: {
    variant: 'padrao',
    content: { target: '2030-01-01T00:00:00.000Z', ended: 'zeros', endText: 'Done' },
    items: [],
  },
} satisfies Record<SectionType, object>;

export const buildSection = (type: SectionType, id: string): Section =>
  sectionSchema.parse({
    id,
    type,
    name: type,
    hidden: false,
    showOn: 'todos',
    padding: 'm',
    align: 'center',
    divider: 'none',
    hide: {},
    offsets: {},
    partStyles: {},
    background: { type: 'tema' },
    animation: {},
    free: [],
    ...FILLERS[type],
  });

export const fixtureSite = (): Site =>
  siteSchema.parse({
    schemaVersion: 6,
    meta: { title: 'Shop', description: '' },
    theme: STARTER_THEME,
    nav: starterNav('Shop', { text: 'Plans', targetSectionId: PRICING }, [
      { text: 'FAQ', targetSectionId: FAQ },
    ]),
    sections: [
      buildSection('hero', HERO),
      buildSection('benefits', BENEFITS),
      buildSection('pricing', PRICING),
      buildSection('faq', FAQ),
      buildSection('cta', CTA),
    ],
    apps: {},
    i18n: { main: 'en', enabled: ['en'], switcher: 'sigla', autoDetect: true, overrides: {} },
    customStyles: { buttons: [], cards: [], backgrounds: [] },
  });

export function siteWith(sections: Section[]): Site {
  const base = fixtureSite();
  const nav = { ...base.nav, button: { text: base.nav.button.text }, links: [] };
  return { ...base, nav, sections };
}

export function fullSite(count: number): Site {
  return siteWith(
    Array.from({ length: count }, (_unused, index) =>
      buildSection(
        SECTION_TYPES[index % SECTION_TYPES.length] ?? 'cta',
        `full${String(index).padStart(6, '0')}`,
      ),
    ),
  );
}

const catalogIds = (prefix: string) =>
  Array.from(
    { length: LIMITS.customStyles },
    (_unused, index) => `${prefix}${String(index).padStart(3, '0')}`,
  );

export function withFullCatalogs(site: Site, kinds: readonly CustomStyleKind[]): Site {
  const { buttons, cards, backgrounds } = site.customStyles;
  const looks = (prefix: string) => catalogIds(prefix).map((id) => ({ name: 'Simples', id }));
  return {
    ...site,
    customStyles: {
      buttons: kinds.includes('buttons') ? looks('button') : buttons,
      cards: kinds.includes('cards') ? looks('card') : cards,
      backgrounds: kinds.includes('backgrounds')
        ? catalogIds('backg').map((id) => ({
            id,
            name: 'Areia',
            background: { type: 'cor' as const, color: '#F4E9D8' },
          }))
        : backgrounds,
    },
  };
}

export function siteOfSize(count: number): Site {
  const extra = Array.from({ length: count - 5 }, (_unused, index) =>
    buildSection('cta', `filler${String(index).padStart(4, '0')}`),
  );
  return siteWith([...fixtureSite().sections, ...extra]);
}

export function makeContext(): ToolContext {
  let counter = 0;
  return {
    siteId: SITE_ID,
    newId: () => {
      counter += 1;
      return `new${String(counter).padStart(8, '0')}`;
    },
    sectionDefaults: (type) => buildSection(type, 'default0001'),
  };
}

export function apply(
  site: Site,
  name: string,
  args: unknown,
  ctx: ToolContext = makeContext(),
): ApplyResult {
  const before = structuredClone(site);
  const result = applyToolCall({ site, rev: 0 }, { name, args }, ctx);
  expect(site).toEqual(before);
  return result;
}

export function applied(
  site: Site,
  name: string,
  args: unknown,
  ctx: ToolContext = makeContext(),
): Site {
  const result = apply(site, name, args, ctx);
  if (!result.ok) throw new Error(`${name} was refused with ${result.code}`);
  expect(siteSchema.safeParse(result.patch.site).success).toBe(true);
  return result.patch.site;
}

export function expectRefused(site: Site, name: string, args: unknown, code: ToolErrorCode) {
  const before = structuredClone(site);
  const run = runTools({ site, rev: 3 }, [{ name, args }], makeContext());
  const [step] = run.steps;
  expect(step).toMatchObject({ ok: false, code });
  expect(run.site).toBe(site);
  expect(run.site).toEqual(before);
  expect(run.rev).toBe(3);
  expect(run.undoGroup).toBeUndefined();
}

export const sectionIn = (site: Site, id: string): Section => {
  const found = site.sections.find((section) => section.id === id);
  if (!found) throw new Error(`no section ${id}`);
  return found;
};

export const MARE: Extract<Site['sections'][number]['background'], { type: 'mare' }> = {
  type: 'mare',
  preset: 'ocean',
  style: 'silk',
  colors: ['#112233', '#445566'],
  background: '#000000',
  speed: 1,
  scale: 1,
  amplitude: 1,
  warp: 1,
  sheen: 0.5,
  grain: 0.1,
  tilt: 0.2,
  seed: 3,
  pointer: 'lens',
  splash: false,
  parallax: false,
  overlay: 0,
};
