import {
  LIMITS,
  LINK_STYLES,
  LOGO_ICONS,
  NAV_LAYOUTS,
  NAV_STYLES,
  SIZES,
  type Site,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { contrast } from '../src/colors.ts';
import { cta, faq, hero, pricing, site, withNav } from './fixtures.ts';

const hostile = '<script>x()</script>"><img src=x onerror=x()>';

const announcement = (patch: Partial<Site['nav']['announcement']>) => ({
  ...site.nav.announcement,
  on: true,
  text: 'Free shipping',
  ...patch,
});

const variable = (page: string, name: string) =>
  new RegExp(`${name}:(#[0-9A-Fa-f]{6})`).exec(page)?.[1] ?? '';

describe('top menu', () => {
  it('draws the brand, the links and the button from the site', () => {
    const page = withNav({});
    expect(page).toContain('class="mb-header"');
    expect(page).toContain(site.nav.brand);
    expect(page).toContain(`href="#${faq.id}"`);
    expect(page).toContain(site.nav.links[0]?.text);
    expect(page).toContain(site.nav.button.text);
  });

  it.each(NAV_LAYOUTS)('marks the %s layout', (layout) => {
    expect(withNav({ layout })).toContain(`data-layout="${layout}"`);
  });

  it.each(NAV_STYLES)('marks the %s style', (style) => {
    expect(withNav({ style })).toContain(`data-style="${style}"`);
  });

  it.each(LINK_STYLES)('marks the %s link style', (linkStyle) => {
    expect(withNav({ linkStyle })).toContain(`data-link-style="${linkStyle}"`);
  });

  it.each(SIZES)('marks the %s size', (size) => {
    expect(withNav({ size })).toContain(`data-size="${size}"`);
  });

  it.each([true, false])('sticky %s', (sticky) => {
    expect(withNav({ sticky }).includes('data-sticky="true"')).toBe(sticky);
  });

  it('leaves the button out when it is off', () => {
    expect(withNav({ showButton: false })).not.toContain('mb-nav-cta');
  });

  it('points the button at the first final call when it has no target', () => {
    const button = { text: 'Go' };
    expect(withNav({ button })).toContain(`href="#${cta.id}"`);
  });
});

describe('top menu links to sections that are hidden or gone', () => {
  const links = [
    { text: 'Gone', targetSectionId: 'missing001' },
    { text: 'Hidden', targetSectionId: faq.id },
    { text: 'Kept', targetSectionId: pricing.id },
  ];

  it('drops links to hidden or missing sections', () => {
    const page = withNav({ links }, [hero, pricing, { ...faq, hidden: true }]);
    expect(page).toContain('Kept');
    expect(page).not.toContain('Gone');
    expect(page).not.toContain('Hidden');
    expect(page).not.toContain('href="#missing001"');
  });

  it('drops the button when its section is hidden', () => {
    const page = withNav({ button: { text: 'Plans', targetSectionId: pricing.id } }, [hero]);
    expect(page).not.toContain('mb-nav-cta');
  });

  it('keeps the bar when nothing is left to link', () => {
    const page = withNav({ links: [], showButton: false }, []);
    expect(page).toContain(site.nav.brand);
    expect(page).not.toContain('<a class="mb-nav-link"');
  });

  it('carries where a linked section shows', () => {
    const page = withNav({ links }, [hero, { ...pricing, showOn: 'pc' }]);
    expect(page).toContain('data-show="pc"');
  });
});

describe('top menu logo', () => {
  it.each(LOGO_ICONS)('draws the %s icon', (icon) => {
    const page = withNav({ logo: { type: 'icone', icon, size: 'm', font: 'titulos' } });
    expect(page).toContain('mb-logo-icon');
  });

  it('draws a dot logo', () => {
    expect(withNav({ logo: { type: 'ponto', size: 'g', font: 'mao' } })).toContain('mb-logo-dot');
  });

  it('shows only the name for an image logo', () => {
    const logo: Site['nav']['logo'] = {
      type: 'imagem',
      imageKey: 'sites/a/logo.png',
      size: 'm',
      font: 'textos',
    };
    const page = withNav({ logo });
    expect(page).toContain(site.nav.brand);
    expect(page).not.toContain('<img');
  });

  it('keeps the longest brand inside a wrapping box', () => {
    const brand = 'W'.repeat(LIMITS.brand);
    expect(withNav({ brand })).toContain(brand);
  });
});

describe('top menu mobile', () => {
  it('uses a hidden checkbox and a labelled button for the menu variant', () => {
    const page = withNav({ mobile: 'menu' });
    expect(page).toContain('type="checkbox"');
    expect(page).toContain('aria-label="Menu"');
    expect(page).toContain('for="mb-nav-toggle"');
    expect(page).toContain('aria-label="Navegação principal"');
  });

  it('keeps the links in the bar for the links variant', () => {
    const page = withNav({ mobile: 'links' });
    expect(page).not.toContain('mb-nav-toggle');
    expect(page).toContain('data-mobile="links"');
  });

  it('adds no script', () => {
    expect(withNav({ announcement: announcement({ marquee: true }) })).not.toContain('<script');
  });
});

describe('announcement bar', () => {
  it('is absent when off', () => {
    expect(withNav({})).not.toContain('mb-announce');
  });

  it('is absent when on with no text', () => {
    expect(withNav({ announcement: announcement({ text: '' }) })).not.toContain('mb-announce');
  });

  it('shows the text over its color with readable text', () => {
    const page = withNav({ announcement: announcement({ color: '#FFF9B0' }) });
    expect(page).toContain('Free shipping');
    expect(page).toContain('background:#FFF9B0');
    expect(page).toContain('color:#');
  });

  it('can be dismissed with no script', () => {
    const page = withNav({ announcement: announcement({ closable: true }) });
    expect(page).toContain('id="mb-ann-off"');
    expect(page).toContain('aria-label="Fechar aviso"');
  });

  it('has no dismiss control when it is not closable', () => {
    expect(withNav({ announcement: announcement({ closable: false }) })).not.toContain(
      'mb-ann-off',
    );
  });

  it('repeats the text hidden from readers for the marquee', () => {
    const page = withNav({ announcement: announcement({ marquee: true }) });
    expect(page).toContain('data-marquee="true"');
    expect(page.split('Free shipping').length - 1).toBe(2);
    expect(page).toContain('aria-hidden="true">Free shipping');
  });

  it('shows the text once without the marquee', () => {
    const page = withNav({ announcement: announcement({ marquee: false }) });
    expect(page.split('Free shipping').length - 1).toBe(1);
  });

  it('keeps the longest text', () => {
    const text = 'x'.repeat(LIMITS.announcement);
    expect(withNav({ announcement: announcement({ text }) })).toContain(text);
  });
});

describe('top menu text stays text', () => {
  it('escapes the brand, the links, the button and the announcement', () => {
    const page = withNav({
      brand: hostile,
      button: { text: hostile, targetSectionId: pricing.id },
      links: [{ text: hostile, targetSectionId: faq.id }],
      announcement: announcement({ text: hostile }),
    });
    expect(page).not.toContain('<script');
    expect(page).not.toContain('<img');
    expect(page).toContain('&lt;script&gt;');
  });
});

describe('top menu contrast', () => {
  const PAGES = ['#FFFFFF', '#000000', '#777777', '#FFF9B0', '#0B0B10'];
  const ACCENTS = ['#FFF9B0', '#0E6E78', '#FF0000', '#777777'];
  const cases = NAV_STYLES.flatMap((style) =>
    PAGES.flatMap((pageBg) => ACCENTS.map((accent) => [style, pageBg, accent] as const)),
  );

  it.each(cases)(
    'keeps the %s menu readable on page %s with accent %s',
    (style, pageBg, accent) => {
      const page = withNav({ style }, site.sections, { pageBg, accent });
      const fg = variable(page, '--mb-nav-fg');
      const bg = variable(page, '--mb-nav-bg');
      expect(fg).not.toBe('');
      expect(bg).not.toBe('');
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(['#FFF9B0', '#000000', '#777777', '#0E6E78'])(
    'keeps a transparent menu readable over a %s first section',
    (color) => {
      const first = { ...hero, background: { type: 'cor' as const, color } };
      const page = withNav({ style: 'transparente' }, [first, cta]);
      expect(
        contrast(variable(page, '--mb-nav-fg'), variable(page, '--mb-nav-bg')),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});
