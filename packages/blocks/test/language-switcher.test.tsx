import { languageCookie, type SwitcherView } from '@marea/schema';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageSwitcher } from '../src/language-switcher.tsx';
import { renderSite } from '../src/render-site.tsx';
import { styles } from './styles-source.ts';
import { site } from './fixtures.ts';

const view = (position: SwitcherView['position'], hostile = 'Español'): SwitcherView => ({
  position,
  label: 'Idioma',
  current: 'es',
  items: [
    { language: 'pt-BR', name: 'Português (Brasil)', href: '/' },
    { language: 'es', name: hostile, href: '/es/' },
    { language: 'zh-Hans', name: '简体中文', href: '/zh-hans/' },
  ],
});

const markup = (switcher?: SwitcherView) =>
  renderToStaticMarkup(renderSite(site, 'es', undefined, switcher));

describe('language switcher', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is absent without a view', () => {
    expect(markup()).not.toContain('mb-switcher');
  });

  it('draws plain links with lang, hreflang and the current language marked', () => {
    const page = markup(view('top'));

    expect(page).toContain('<nav class="mb-switcher" data-position="top" aria-label="Idioma">');
    expect(page).toContain('<a href="/" lang="pt-BR" hrefLang="pt-BR">Português (Brasil)</a>');
    expect(page).toContain('<a href="/es/" lang="es" hrefLang="es" aria-current="true">');
    expect(page).toContain('<a href="/zh-hans/" lang="zh-Hans" hrefLang="zh-Hans">简体中文</a>');
    expect(page.match(/aria-current/g)).toHaveLength(1);
  });

  it('sits before the menu at the top and after the last section in the footer', () => {
    const top = markup(view('top'));
    const footer = markup(view('footer'));

    expect(top.indexOf('mb-switcher')).toBeLessThan(top.indexOf('mb-header'));
    expect(footer.indexOf('mb-switcher')).toBeGreaterThan(footer.indexOf('mb-header'));
    expect(footer.lastIndexOf('<section')).toBeLessThan(footer.indexOf('mb-switcher'));
  });

  it('keeps the menu below the switcher when the menu is not sticky', () => {
    const page = markup(view('top'));

    expect(page).toMatch(/<\/nav><header class="mb-header"/u);
    expect(styles).toMatch(
      /\.mb-switcher\[data-position='top'\] \+ \.mb-header:not\(\[data-sticky\]\) \{\s+position: relative;/u,
    );
  });

  it('draws the links at full opacity so the page text contrast is kept', () => {
    const rules = styles.slice(
      styles.indexOf('.mb-switcher {'),
      styles.indexOf('.mb-switcher[data-position='),
    );

    expect(rules).not.toContain('opacity');
  });

  it('renders names as text', () => {
    const page = markup(view('top', '<img src=x onerror=x()>'));

    expect(page).not.toContain('<img src=x');
    expect(page).toContain('&lt;img src=x onerror=x()&gt;');
  });

  it('remembers the chosen language in a cookie when a link is clicked', () => {
    vi.stubGlobal('document', { cookie: '' });
    const nav = LanguageSwitcher({ view: view('top') }) as ReactElement<{
      children: ReactElement<{ onClick: () => void }>[];
    }>;

    nav.props.children[2]?.props.onClick();

    expect(document.cookie).toBe(languageCookie('zh-Hans'));
  });
});
