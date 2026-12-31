import { LIMITS, siteSchema, type Site } from '@marea/schema';
import example from '../../schema/examples/basic-site.json' with { type: 'json' };

export const base = siteSchema.parse(example);

function find<Type extends Site['sections'][number]['type']>(type: Type) {
  const found = base.sections.find((section) => section.type === type);
  if (!found) throw new Error(`the example site has no ${type} section`);
  return found as Extract<Site['sections'][number], { type: Type }>;
}

export const faq = find('faq');
export const pricing = find('pricing');
export const place = find('map');
export const contact = find('contact');
export const newsletter = find('newsletter');
export const booking = find('booking');

export const fullPage = (): Site => ({
  ...base,
  sections: Array.from({ length: LIMITS.sections }, (_, index) => ({
    ...faq,
    id: `faqfiller${String(index).padStart(3, '0')}`,
  })),
});

export const plan = (id: string, amount: number, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Plan ${id}`,
  price: { type: 'amount', amount_minor: amount, currency: 'BRL' },
  period: 'month',
  ...extra,
});

const config = (patch: Record<string, unknown> = {}) => ({
  sectionId: 'pricing0001',
  billing: { cycle: 'ambos', annualDiscount: 20 },
  trial: { on: false },
  rules: { reminder: true, selfCancel: true, planChange: true },
  ...patch,
});

export const published = (
  patch: Record<string, unknown> = {},
  items: unknown[] = [plan('basic00001', 1000), plan('free000001', 0)],
  enabled = true,
  section: Record<string, unknown> = {},
) => ({
  apps: { plans: { enabled, config: config(patch) } },
  sections: [{ id: 'pricing0001', type: 'pricing', hidden: false, hide: {}, items, ...section }],
});
