const planItem = (id: string, name: string, amountMinor: number) => ({
  id,
  name,
  price: { type: 'amount', amount_minor: amountMinor, currency: 'BRL' },
  period: 'month',
});

export const BASIC = planItem('basic00001', 'Basic', 4990);

export const PRO = planItem('pro0000001', 'Pro', 9990);

export const siteJson = (
  trial: unknown = { on: false },
  items: unknown[] = [BASIC],
  section: Record<string, unknown> = {},
) =>
  JSON.stringify({
    apps: {
      plans: {
        enabled: true,
        config: {
          sectionId: 'pricing0001',
          billing: { cycle: 'mensal', annualDiscount: 0 },
          trial,
          rules: { reminder: true, selfCancel: true, planChange: true },
        },
      },
    },
    sections: [{ id: 'pricing0001', type: 'pricing', hidden: false, hide: {}, items, ...section }],
  });
