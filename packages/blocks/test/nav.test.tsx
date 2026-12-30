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
import { navPalette } from '../src/nav-palette.ts';
import { styles } from './styles-source.ts';
import { cta, faq, hero, pricing, site, withNav } from './fixtures.ts';

const hostile = '<script>x()</script>"><img src=x onerror=x()>';

const announcement = (patch: Partial<Site['nav']['announcement']>) => ({
  ...site.nav.announcement,
  on: true,
  text: 'Free shipping',
  ...patch,
});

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

  it('draws an image logo from the site images with the name as its text', () => {
    const logo: Site['nav']['logo'] = {
      type: 'imagem',
      imageKey: 'sites/a/img/logo123456.png',
      size: 'm',
      font: 'textos',
    };
    const page = withNav({ logo, brand: hostile });
    expect(page).toContain(
      '<img class="mb-logo-img" src="/_img/logo123456.png" alt="&lt;script&gt;',
    );
    expect(page).not.toContain('mb-brand-text');
    expect(page).not.toContain('<script');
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
    expect(page).toMatch(/for="[^"]+-menu"/u);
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
    expect(page).toMatch(/id="[^"]+-ann"/u);
    expect(page).not.toContain('id="mb-ann-off"');
    expect(page).toContain('aria-label="Fechar aviso"');
  });

  it('has no dismiss control when it is not closable', () => {
    expect(withNav({ announcement: announcement({ closable: false }) })).not.toContain(
      'mb-ann-off',
    );
  });

  it('marks the marquee and shows the text once', () => {
    const page = withNav({ announcement: announcement({ marquee: true }) });
    expect(page).toContain('data-marquee="true"');
    expect(page.split('Free shipping').length - 1).toBe(1);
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

const first = (background: Site['sections'][number]['background']) => ({
  ...hero,
  background,
});

const GRADIENT = { type: 'degrade' as const, from: '#FFF9B0', to: '#0B0B10', angle: 135 as const };

const BACKGROUNDS = [
  { type: 'tema' as const },
  { type: 'cor' as const, color: '#FFF9B0' },
  { type: 'cor' as const, color: '#000000' },
  { type: 'cor' as const, color: '#777777' },
  GRADIENT,
  { ...GRADIENT, from: '#0E6E78', to: '#FFFFFF', angle: 90 as const },
  {
    type: 'imagem' as const,
    imageKey: 'sites/a/img/photo12345.webp',
    effect: 'parada' as const,
    overlay: 0 as const,
  },
];

describe('top menu contrast', () => {
  const PAGES = ['#FFFFFF', '#000000', '#777777', '#FFF9B0', '#0B0B10'];
  const ACCENTS = ['#FFF9B0', '#0E6E78', '#FF0000', '#777777'];
  const cases = NAV_STYLES.flatMap((style) =>
    PAGES.flatMap((pageBg) =>
      ACCENTS.flatMap((accent) =>
        BACKGROUNDS.map((background) => [style, pageBg, accent, background] as const),
      ),
    ),
  );

  it.each(cases)(
    'keeps the %s menu readable on page %s, accent %s, first section %j',
    (style, pageBg, accent, background) => {
      const candidate = {
        ...site,
        theme: { ...site.theme, pageBg, accent },
        nav: { ...site.nav, style },
      };
      const { fg, backdrops, dim } = navPalette(candidate, first(background), new Map());
      for (const backdrop of backdrops) {
        expect(contrast(fg, backdrop)).toBeGreaterThanOrEqual(4.5);
      }
      expect(dim).toBeGreaterThanOrEqual(0.85);
      expect(dim).toBeLessThanOrEqual(1);
    },
  );

  it('takes the text color from the first section for a see-through menu', () => {
    const dark = navPalette(site, first({ type: 'cor', color: '#000000' }), new Map());
    const light = navPalette(site, first({ type: 'cor', color: '#FFFFFF' }), new Map());
    expect(contrast(dark.fg, '#000000')).toBeGreaterThan(contrast(dark.fg, '#FFFFFF'));
    expect(contrast(light.fg, '#FFFFFF')).toBeGreaterThan(contrast(light.fg, '#000000'));
  });

  it('keeps the first section background untouched for a transparent menu', () => {
    const page = withNav({ style: 'transparente' });
    expect(page).toContain('--mb-nav-bg-d:transparent');
    expect(page).toContain('--mb-nav-blur-d:0px');
  });

  it('blurs and tints the glass and floating menus', () => {
    expect(withNav({ style: 'vidro' })).toContain('--mb-nav-blur-d:14px');
    expect(withNav({ style: 'flutuante' })).toMatch(/--mb-nav-bg-d:rgba\(/u);
  });
});

describe('top menu targets and extras', () => {
  const celCta = { ...cta, id: 'celcta0001', showOn: 'cel' as const };

  it('keeps the button when the first final call shows only on phones and another exists', () => {
    const page = withNav({ button: { text: 'Go' } }, [hero, celCta, cta]);
    expect(page).toContain(`href="#${cta.id}"`);
    expect(page).not.toContain('href="#celcta0001"');
  });

  it('marks a button whose only target shows on phones', () => {
    const page = withNav({ button: { text: 'Go' } }, [hero, celCta]);
    expect(page).toContain('href="#celcta0001"');
    expect(page).toContain('class="mb-nav-cta" data-show="cel"');
  });

  it('links the brand to a section that shows everywhere', () => {
    const page = withNav({}, [{ ...hero, showOn: 'pc' }, pricing]);
    expect(page).toContain(`class="mb-brand" href="#${pricing.id}"`);
    expect(page).not.toContain(`class="mb-brand" href="#${hero.id}"`);
  });

  it('draws social links with safe attributes', () => {
    const social = [{ network: 'instagram' as const, url: 'https://instagram.com/ateliemare' }];
    const page = withNav({ social });
    expect(page).toContain('href="https://instagram.com/ateliemare"');
    expect(page).toContain('rel="noopener noreferrer"');
    expect(page).toContain('aria-label="Instagram"');
  });

  it('still draws and filters social links where URL.parse does not exist', () => {
    const original = Object.getOwnPropertyDescriptor(URL, 'parse');
    Object.defineProperty(URL, 'parse', { value: undefined, configurable: true, writable: true });
    try {
      const good = [{ network: 'instagram' as const, url: 'https://instagram.com/ateliemare' }];
      const bad = [{ network: 'instagram' as const, url: 'javascript:alert(1)' }];

      expect(withNav({ social: good })).toContain('href="https://instagram.com/ateliemare"');
      expect(withNav({ social: bad })).not.toContain('javascript:');
    } finally {
      if (original) Object.defineProperty(URL, 'parse', original);
    }
  });

  it('never draws a social link that is not https', () => {
    const social = [{ network: 'instagram' as const, url: 'javascript:alert(1)' }];
    expect(withNav({ social })).not.toContain('javascript:');
  });
});

describe('top menu per device', () => {
  const dark = { type: 'cor' as const, color: '#000000' };
  const light = { type: 'cor' as const, color: '#FFFFFF' };
  const sections = [
    { ...hero, id: 'heropc0001', showOn: 'pc' as const, background: dark },
    { ...hero, id: 'herocel001', showOn: 'cel' as const, background: light },
    cta,
  ];
  const fg = (page: string, suffix: 'd' | 'm') =>
    new RegExp(`--mb-nav-fg-${suffix}:(#[0-9A-Fa-f]{6})`, 'u').exec(page)?.[1] ?? '';

  it('takes the colors for each device from the first section that shows there', () => {
    const page = withNav({ style: 'transparente' }, sections);
    expect(contrast(fg(page, 'd'), '#000000')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(fg(page, 'm'), '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('marks the first section of each device to clear the menu', () => {
    const page = withNav({}, sections);
    expect(page).toMatch(/id="heropc0001"[^>]*data-lead-pc="true"/u);
    expect(page).toMatch(/id="herocel001"[^>]*data-lead-cel="true"/u);
    expect(page.split('data-lead-pc').length - 1).toBe(1);
  });

  it('marks the announcement so the first section can clear it', () => {
    expect(withNav({ announcement: announcement({}) }, sections)).toContain('data-nav-ann="true"');
    expect(withNav({}, sections)).not.toContain('data-nav-ann');
  });
});

describe('announcement marquee by keyboard', () => {
  it('can be focused to pause when it cannot be closed', () => {
    const page = withNav({ announcement: announcement({ marquee: true, closable: false }) });
    expect(page).toContain('tabindex="0"');
    expect(page).toContain('aria-label="Aviso"');
  });

  it('is paused through its close control when it can be closed', () => {
    const page = withNav({ announcement: announcement({ marquee: true, closable: true }) }, [hero]);
    expect(page).not.toContain('tabindex="0"');
  });
});

describe('top menu sizes and fallbacks', () => {
  const logo = (size: 'p' | 'm' | 'g') => ({ ...site.nav.logo, size });

  it('sizes the logo apart from the menu', () => {
    const page = withNav({ size: 'g', logo: logo('m') });
    expect(page).toContain('data-nav-size="g"');
    expect(page).toContain('data-nav-logo="m"');
    expect(styles).toMatch(/data-nav-logo='m'\][^{]*\{\s*--mb-logo: 26px;/u);
    expect(styles).toMatch(/data-nav-size='g'\][^{]*\{\s*--mb-nav-pad: 26px;\s*\}/u);
  });

  it.each(['p', 'm', 'g'] as const)('marks the %s logo size', (size) => {
    expect(withNav({ logo: logo(size) })).toContain(`data-nav-logo="${size}"`);
  });

  it('closes the announcement space without :has support', () => {
    expect(styles).toMatch(/\.mb-ann-off:checked ~ \.mb-nav \{\s*--mb-ann-h: 0px;/u);
  });
});
