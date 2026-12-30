import { FONTS, HEADING_WEIGHTS } from '@marea/schema';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FontFields } from './font-fields.tsx';
import { FONT_PAIRS } from './font-pairs.ts';
import { found, open, revealAll, site } from '../render-editor.tsx';

const named = (role: string, name: string | RegExp) => screen.getByRole(role, { name });
const options = () => {
  const list = screen.queryByRole('listbox');
  return list ? within(list).queryAllByRole('option') : [];
};
const polish = { ...site.i18n, main: 'pl' as const, enabled: ['pl' as const] };

function openCatalog() {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onPair = vi.fn();
  render(
    <FontFields
      locale="pt-BR"
      theme={{ ...site.theme, fontHeading: 'Inter' }}
      i18n={polish}
      onChange={onChange}
      onPair={onPair}
    />,
  );
  return { user, onChange, onPair, search: named('combobox', 'Buscar fonte') };
}

afterEach(cleanup);

describe('font catalog', () => {
  it('shows the whole catalog and announces how many fonts match', async () => {
    const { user, search } = openCatalog();

    expect(search.getAttribute('placeholder')).toBe(
      `Procurar entre ${String(FONTS.length)} fontes…`,
    );
    expect(options()).toHaveLength(FONTS.length);
    await user.type(search, 'playfair');

    expect(options()).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Fontes encontradas: 1');
  });

  it('filters by category', async () => {
    const { user } = openCatalog();

    await user.click(named('button', 'Monoespaçada'));

    expect(options()).toHaveLength(9);
  });

  it('chooses with the arrows and Enter and keeps the catalog open', async () => {
    const { user, onChange, search } = openCatalog();

    await user.type(search, 'mono');
    await user.keyboard('{ArrowDown}');
    const active = search.getAttribute('aria-activedescendant') ?? '';
    expect(document.getElementById(active)).toBe(options()[1]);
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('fontHeading', expect.stringMatching(/mono/i));
    expect(options().length).toBeGreaterThan(0);
  });

  it('says so when no font has the typed name', async () => {
    const { user, search } = openCatalog();

    await user.type(search, 'zzzz');

    expect(options()).toHaveLength(0);
    expect(screen.getByText('Nenhuma fonte com esse nome. Tente outra palavra.')).toBeTruthy();
  });

  it('changes the body font after choosing the texts target', async () => {
    const { user, onChange } = openCatalog();

    await user.click(named('radio', 'Textos'));
    expect(named('listbox', 'Fonte dos textos')).toBeTruthy();
    await user.type(named('combobox', 'Buscar fonte'), 'lora');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('fontBody', 'Lora');
  });

  it('disables a pair that needs letters the site language lacks', async () => {
    const { user, onPair } = openCatalog();
    const tech = named('radio', 'Tecnológica: Orbitron + Space Grotesk');

    await user.click(tech);

    expect(tech.hasAttribute('disabled')).toBe(true);
    expect(onPair).not.toHaveBeenCalled();
  });

  it('applies a font pair through its own callback', async () => {
    const { user, onChange, onPair } = openCatalog();

    await user.click(named('radio', 'Elegante: Instrument Serif + Inter'));

    expect(onPair).toHaveBeenCalledExactlyOnceWith('Instrument Serif', 'Inter', 400);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('refuses a font without latin-ext on a Polish site and says why', async () => {
    const { user, onChange, search } = openCatalog();

    await user.type(search, 'prata');
    const [prata] = options();
    await user.keyboard('{Enter}');

    expect(prata?.getAttribute('aria-disabled')).toBe('true');
    expect(prata?.textContent).toContain('Indisponível');
    expect(prata?.textContent).not.toContain('latin-ext');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('loads the preview face only when the item is seen', async () => {
    const { user, search } = openCatalog();
    await user.type(search, 'lora');
    const name = () => options()[0]?.querySelector('span');

    expect(name()?.style.fontFamily).toBe('');
    act(revealAll);

    expect(name()?.style.fontFamily).toContain('Lora');
  });
});

describe('font pairs', () => {
  it('only use fonts of the catalog and weights the theme allows', () => {
    for (const pair of FONT_PAIRS) {
      expect(FONTS).toContain(pair.heading);
      expect(FONTS).toContain(pair.body);
      expect(HEADING_WEIGHTS).toContain(pair.weight);
    }
  });
});

describe('active option', () => {
  it('shows the outline and the active descendant only while the arrows drive the search', async () => {
    const { user, search } = openCatalog();
    const outlined = () => options().filter((option) => option.className.includes('outline-2'));

    expect(outlined()).toHaveLength(0);
    expect(search.getAttribute('aria-activedescendant')).toBeNull();
    await user.click(search);
    await user.keyboard('{ArrowDown}');
    expect(outlined()).toHaveLength(1);
    expect(search.getAttribute('aria-activedescendant')).not.toBeNull();

    await user.click(found(options()[3]));
    expect(outlined()).toHaveLength(0);
    expect(search.getAttribute('aria-activedescendant')).toBeNull();
  });

  it('starts clean after switching between titles and texts', async () => {
    const { user, search } = openCatalog();

    await user.click(search);
    await user.keyboard('{ArrowDown}');
    await user.click(named('radio', 'Textos'));

    expect(options().filter((option) => option.className.includes('outline-2'))).toHaveLength(0);
    expect(named('combobox', 'Buscar fonte').getAttribute('aria-activedescendant')).toBeNull();
  });

  it('is a plain text field, not a search box with its own clear button', () => {
    const { search } = openCatalog();

    expect(search.getAttribute('type')).toBe('text');
  });
});

describe('font warning', () => {
  const theme = { ...site.theme, fontBody: 'Satisfy' };
  const fields = (i18n: typeof site.i18n) => (
    <FontFields locale="pt-BR" theme={theme} i18n={i18n} onChange={vi.fn()} onPair={vi.fn()} />
  );

  it('appears as soon as the site language needs other letters', async () => {
    const view = render(fields(site.i18n));
    expect(screen.queryByRole('alert')).toBeNull();

    view.rerender(fields(polish));

    expect(screen.getByRole('alert').textContent).toContain('Satisfy');
    await userEvent.setup().click(named('button', 'Trocar a fonte dos textos'));
    expect(named('listbox', 'Fonte dos textos')).toBeTruthy();
  });

  it('shows in the appearance tab and blocks publishing', async () => {
    const user = open({ site: { ...site, theme, i18n: polish } });

    const publish = screen.getByRole<HTMLButtonElement>('button', { name: 'Publicar' });
    expect(publish.disabled).toBe(true);
    expect(screen.getByText(/^Troque a fonte/)).toBeTruthy();
    await user.click(named('tab', 'Aparência'));

    expect(screen.getByRole('alert').textContent).toContain('Satisfy');
  });
});
