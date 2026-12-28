import { describe, expect, it } from 'vitest';
import { html, site } from './fixtures.ts';

const listed = site.sections.filter((section) => section.items.length > 0);

describe('sections whose items were stripped from the public page', () => {
  it.each(listed.map((section) => [section.type, section] as const))(
    'renders a %s section with hidden items and no items left',
    (_type, section) => {
      const stripped = { ...section, hide: { ...section.hide, itens: true }, items: [] };

      expect(() => html([stripped as typeof section])).not.toThrow();
    },
  );

  it('draws the same page as the one with the items present but hidden', () => {
    const pricing = listed.find((section) => section.type === 'pricing');
    if (pricing === undefined) throw new Error('the example site has no pricing section');
    const hidden = { ...pricing, hide: { ...pricing.hide, itens: true } };

    expect(html([{ ...hidden, items: [] }])).toBe(html([hidden]));
  });
});
