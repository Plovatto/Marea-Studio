import type { PlansConfig, Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderSite } from '../src/index.ts';
import { pricing, site } from './fixtures.ts';

const config = (patch: Partial<PlansConfig>, enabled = true): Site => ({
  ...site,
  sections: [pricing],
  apps: {
    plans: {
      enabled,
      config: {
        sectionId: pricing.id,
        billing: { cycle: 'mensal', annualDiscount: 0 },
        trial: { on: false },
        rules: { reminder: true, selfCancel: true, planChange: true },
        ...patch,
      },
    },
  },
});

const page = (target: Site) => renderToStaticMarkup(renderSite(target, 'pt-BR'));

describe('pricing block with the plans app', () => {
  it('stays as written when the app is off or the cycle is monthly', () => {
    const plain = page({ ...site, sections: [pricing] });

    expect(page(config({}, false))).toBe(plain);
    expect(page(config({}))).toBe(plain);
  });

  it('adds the yearly price and the discount when both cycles are offered', () => {
    const markup = page(config({ billing: { cycle: 'ambos', annualDiscount: 20 } }));

    expect(markup).toContain('278,40/ano');
    expect(markup).toContain('economize 20%');
    expect(markup).toContain('/mês');
  });

  it('omits the saving when the discount is zero', () => {
    const markup = page(config({ billing: { cycle: 'ambos', annualDiscount: 0 } }));

    expect(markup).toContain('348/ano');
    expect(markup).not.toContain('economize');
  });

  it('shows only the yearly price when the plan is billed yearly', () => {
    const markup = page(config({ billing: { cycle: 'anual', annualDiscount: 0 } }));

    expect(markup).toContain('348');
    expect(markup).toContain('/ano');
    expect(markup).not.toContain('/mês');
  });

  it('keeps plans on request without a yearly line and shows the trial days', () => {
    const markup = page(
      config({
        billing: { cycle: 'ambos', annualDiscount: 10 },
        trial: { on: true, days: 7, askCard: false },
      }),
    );

    expect(markup.split('ou R$')).toHaveLength(2);
    expect(markup).toContain('7 dias grátis');
  });

  it('ignores a config that points to another section', () => {
    const other = config({
      sectionId: 'pricing0099',
      billing: { cycle: 'anual', annualDiscount: 0 },
    });

    expect(page(other)).toBe(page({ ...site, sections: [pricing] }));
  });
});
