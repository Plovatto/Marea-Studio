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
) => ({
  apps: { plans: { enabled, config: config(patch) } },
  sections: [{ id: 'pricing0001', type: 'pricing', items }],
});
