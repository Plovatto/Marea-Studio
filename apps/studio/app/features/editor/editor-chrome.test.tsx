import {
  apps,
  assistant,
  chrome,
  createTranslator,
  elementStyle,
  phone,
  studio,
} from '@marea/i18n';
import { APP_IDS } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardOf } from './app-card-texts.ts';
import { found, lightSystem, open, site } from './render-editor.tsx';

const t = createTranslator(studio);
const tChrome = createTranslator(chrome);
const tPhone = createTranslator(phone);
const tApps = createTranslator(apps);
const tStyle = createTranslator(elementStyle);
const tAssistant = createTranslator(assistant);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Object.assign(window, { matchMedia: lightSystem });
  vi.restoreAllMocks();
});

const header = () => found(document.querySelector('header'));
const named = (role: string, name: string) => screen.getByRole(role, { name });

describe('editor chrome keeps every control of the previous editor', () => {
  it('keeps the top bar controls and adds the mockup ones', () => {
    open({ locale: 'en' });
    const bar = within(header());

    expect(bar.getByRole('link', { name: t('en', 'backToSites') })).toBeTruthy();
    expect(bar.getByRole('heading', { name: 'Loja' })).toBeTruthy();
    expect(bar.getAllByRole('status')[0]).toBeTruthy();
    expect(bar.getByRole('button', { name: t('en', 'undo') })).toBeTruthy();
    expect(bar.getByRole('button', { name: t('en', 'redo') })).toBeTruthy();
    expect(bar.getByRole('button', { name: t('en', 'themeToDark') })).toBeTruthy();
    expect(bar.getByRole('button', { name: t('en', 'publish') })).toBeTruthy();
    expect(bar.getByRole('button', { name: t('en', 'deleteSite') })).toBeTruthy();
    expect(bar.getAllByRole('radio')).toHaveLength(3);
    expect(bar.getByRole('searchbox', { name: tChrome('en', 'searchLabel') })).toBeTruthy();
    expect(bar.getByRole('button', { name: tChrome('en', 'versions') })).toBeTruthy();
    expect(bar.getByRole('button', { name: tPhone('en', 'preview') })).toBeTruthy();
  });

  it('keeps the secondary controls reachable in the More menu', async () => {
    const user = open({ locale: 'en' });
    const more = named('button', tChrome('en', 'moreMenu'));
    const panel = found(document.getElementById(more.getAttribute('aria-controls') ?? ''));

    expect(panel.hasAttribute('data-open')).toBe(false);
    await user.click(more);
    expect(panel.hasAttribute('data-open')).toBe(true);
    expect(more.getAttribute('aria-expanded')).toBe('true');

    const menu = within(panel);
    expect(menu.getByRole('button', { name: t('en', 'deleteSite') })).toBeTruthy();
    expect(within(header()).getByText(t('en', 'neverPublished'))).toBeTruthy();
    expect(menu.getByText(t('en', 'aiMeter', { used: 18, quota: 30 }))).toBeTruthy();
    expect(within(header()).getByRole('button', { name: t('en', 'publish') })).toBeTruthy();

    await user.keyboard('{Escape}');
    expect(panel.hasAttribute('data-open')).toBe(false);
  });

  it('draws undo and redo as 39 px icon buttons', () => {
    open({ locale: 'en' });

    for (const key of ['undo', 'redo'] as const) {
      const button = named('button', t('en', key));
      expect(button.className).toContain('size-[39px]');
      expect(button.textContent).toBe('');
    }
  });

  it('keeps every panel tab and puts the assistant last', () => {
    open({ locale: 'en' });
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);

    expect(tabs).toEqual([
      t('en', 'tabPage'),
      t('en', 'tabAdd'),
      tApps('en', 'tabLabel'),
      t('en', 'tabAppearance'),
      tChrome('en', 'tabSite'),
      tAssistant('en', 'tabLabel'),
    ]);
  });

  it('keeps every section control on each row', () => {
    open({ locale: 'en' });
    const rows = within(found(document.querySelector('ol'))).getAllByRole('listitem');

    expect(rows).toHaveLength(site.sections.length);
    for (const row of rows) {
      const view = within(row);
      expect(view.getByRole('button', { name: t('en', 'moveUp') })).toBeTruthy();
      expect(view.getByRole('button', { name: t('en', 'moveDown') })).toBeTruthy();
      expect(view.getByRole('button', { name: t('en', 'removeSection') })).toBeTruthy();
      expect(view.getByRole('button', { name: t('en', 'hideSection') })).toBeTruthy();
      expect(view.getByRole('button', { name: tStyle('en', 'duplicateSection') })).toBeTruthy();
      expect(view.getAllByRole('button')).toHaveLength(6);
    }
    expect(screen.getByRole('button', { name: t('en', 'navTitle') })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: t('en', 'addSection') })).toBeTruthy();
  });

  it('keeps every app reachable from the grid', async () => {
    const user = open({ locale: 'en' });
    await user.click(screen.getByRole('tab', { name: tApps('en', 'tabLabel') }));

    for (const app of APP_IDS) {
      const name = `${tApps('en', 'open')}: ${cardOf('en', app).name}`;
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });
});

describe('editor chrome behavior', () => {
  it('scrolls the preview to a section when its row is picked', async () => {
    const scrolled: string[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this.id);
    });
    const user = open({ locale: 'en' });
    const second = site.sections[1];
    if (!second) throw new Error('site has one section');

    await user.click(screen.getByRole('button', { name: second.name }));

    expect(scrolled).toContain(second.id);
  });

  it('shows each section background type on its row', () => {
    open({ locale: 'en' });
    const first = within(found(document.querySelector('ol'))).getAllByRole('listitem')[0];

    expect(within(found(first)).getByText(t('en', 'bgTheme'))).toBeTruthy();
  });

  it('finds an option and opens it', async () => {
    const user = open({ locale: 'en' });

    await user.type(
      screen.getByRole('searchbox', { name: tChrome('en', 'searchLabel') }),
      cardOf('en', 'whatsapp').name.slice(0, 5),
    );
    await user.click(
      screen.getByRole('button', { name: new RegExp(cardOf('en', 'whatsapp').name) }),
    );

    expect(named('tab', tApps('en', 'tabLabel')).getAttribute('aria-selected')).toBe('true');
  });

  it('says so when nothing matches', async () => {
    const user = open({ locale: 'en' });

    await user.type(
      screen.getByRole('searchbox', { name: tChrome('en', 'searchLabel') }),
      'zzzzzz',
    );

    expect(screen.getByText(tChrome('en', 'searchNone'))).toBeTruthy();
  });

  it('lists the site-wide settings in the Site tab and opens one in Apps', async () => {
    const user = open({ locale: 'en' });
    await user.click(named('tab', tChrome('en', 'tabSite')));
    const name = cardOf('en', 'whatsapp').name;

    await user.click(named('button', tChrome('en', 'siteOpen', { name })));

    expect(named('tab', tApps('en', 'tabLabel')).getAttribute('aria-selected')).toBe('true');
  });

  it('lists past changes in Versions and goes back to one', async () => {
    const user = open({ locale: 'en' });
    await user.click(
      screen.getAllByRole('button', { name: t('en', 'hideSection') })[0] ?? document.body,
    );
    expect(screen.getAllByRole('button', { name: t('en', 'showSection') })).toHaveLength(1);

    await user.click(named('button', tChrome('en', 'versions')));
    await user.click(named('button', tChrome('en', 'versionBack')));

    expect(screen.queryAllByRole('button', { name: t('en', 'showSection') })).toHaveLength(0);
  });

  it('switches to the preview and back without losing the panels', async () => {
    const user = open({ locale: 'en' });

    await user.click(named('button', tPhone('en', 'preview')));
    expect(screen.getByTestId('preview-frame')).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();

    await user.click(named('button', tPhone('en', 'editing')));
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.queryByTestId('preview-frame')).toBeNull();
  });

  it('shows the first steps with their progress', () => {
    open({ locale: 'en' });

    expect(
      screen.getByRole('button', { name: new RegExp(tChrome('en', 'guideTitle')) }),
    ).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuemax')).toBe('4');
  });

  it('does not tick a step because its tab was visited', async () => {
    const user = open({ locale: 'en' });

    await user.click(named('tab', t('en', 'tabAppearance')));
    await user.click(named('tab', t('en', 'tabPage')));

    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('leaves the preview when search opens a panel', async () => {
    const user = open({ locale: 'en' });
    await user.click(named('button', tPhone('en', 'preview')));

    await user.type(screen.getByRole('searchbox', { name: tChrome('en', 'searchLabel') }), 'whats');
    await user.click(
      screen.getByRole('button', { name: new RegExp(cardOf('en', 'whatsapp').name) }),
    );

    expect(screen.queryByTestId('preview-frame')).toBeNull();
    expect(named('tab', tApps('en', 'tabLabel')).getAttribute('aria-selected')).toBe('true');
  });

  it('opens the WhatsApp panel from the search', async () => {
    const user = open({ locale: 'en' });
    const { name } = cardOf('en', 'whatsapp');

    await user.type(
      screen.getByRole('searchbox', { name: tChrome('en', 'searchLabel') }),
      name.slice(0, 5),
    );
    await user.click(screen.getByRole('button', { name: new RegExp(name) }));

    expect(screen.queryByRole('button', { name: `${tApps('en', 'open')}: ${name}` })).toBeNull();
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  });
});

describe('editor chrome menus', () => {
  const panelOf = (trigger: HTMLElement) =>
    found(document.getElementById(trigger.getAttribute('aria-controls') ?? ''));

  const askToDelete = async (user: ReturnType<typeof open>) => {
    const more = named('button', tChrome('en', 'moreMenu'));
    const panel = panelOf(more);
    await user.click(more);
    await user.click(within(panel).getByRole('button', { name: t('en', 'deleteSite') }));
    return { more, panel };
  };

  it('keeps Unpublish, the address and the full state in the More menu once published', () => {
    open({ locale: 'en', publication: 'published' });
    const panel = within(panelOf(named('button', tChrome('en', 'moreMenu'))));

    expect(panel.getByRole('button', { name: t('en', 'unpublish') })).toBeTruthy();
    expect(panel.getByRole('link', { name: 'loja.plovatto.dev' })).toBeTruthy();
    expect(
      panel.getByText(tChrome('en', 'stateIn', { state: t('en', 'publishedStatus') })),
    ).toBeTruthy();
  });

  it('closes a confirmation first, then the menu, and gives the focus back each time', async () => {
    const user = open({ locale: 'en' });
    const row = within(found(document.querySelector('ol'))).getAllByRole('button', {
      pressed: false,
    })[0];
    await user.click(found(row));
    const { more, panel } = await askToDelete(user);

    await user.keyboard('{Escape}');
    expect(panel.hasAttribute('data-open')).toBe(true);
    expect(document.activeElement).toBe(
      within(panel).getByRole('button', { name: t('en', 'deleteSite') }),
    );

    await user.keyboard('{Escape}');
    expect(panel.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(more);
    expect(found(row).getAttribute('aria-pressed')).toBe('true');
  });

  it('closes the More menu when the focus leaves it with Tab', async () => {
    const user = open({ locale: 'en' });
    const { panel } = await askToDelete(user);
    await user.keyboard('{Escape}');

    await user.tab();

    expect(panel.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(named('button', t('en', 'publish')));
  });

  it('gives the focus back to Versions after Escape and after going back', async () => {
    const user = open({ locale: 'en' });
    await user.click(
      screen.getAllByRole('button', { name: t('en', 'hideSection') })[0] ?? document.body,
    );
    const versions = named('button', tChrome('en', 'versions'));

    await user.click(versions);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: tChrome('en', 'versionsTitle') })).toBeNull();
    expect(document.activeElement).toBe(versions);

    await user.click(versions);
    await user.click(named('button', tChrome('en', 'versionBack')));
    expect(document.activeElement).toBe(versions);
  });
});
