import { FONTS } from '@marea/schema';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FontFields } from './font-fields.tsx';
import { open, revealAll, site } from './render-editor.tsx';

const named = (role: string, name: string | RegExp) => screen.getByRole(role, { name });
const options = () => {
  const list = screen.queryByRole('listbox');
  return list ? within(list).queryAllByRole('option') : [];
};
const heading = () => named('button', /^Fonte dos títulos:/);
const polish = { ...site.i18n, main: 'pl' as const, enabled: ['pl' as const] };

async function openCatalog() {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <FontFields
      locale="pt-BR"
      theme={{ ...site.theme, fontHeading: 'Inter' }}
      i18n={polish}
      onChange={onChange}
    />,
  );
  await user.click(heading());
  return { user, onChange, search: named('combobox', 'Buscar fonte') };
}

afterEach(cleanup);

describe('font catalog', () => {
  it('focuses the search and announces how many fonts match', async () => {
    const { user, search } = await openCatalog();

    expect(document.activeElement).toBe(search);
    expect(options()).toHaveLength(FONTS.length);
    await user.type(search, 'playfair');

    expect(options()).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Fontes encontradas: 1');
  });

  it('filters by category', async () => {
    const { user } = await openCatalog();

    await user.selectOptions(named('combobox', 'Categoria'), 'mono');

    expect(options()).toHaveLength(9);
  });

  it('chooses with the arrows and Enter and returns focus to the button', async () => {
    const { user, onChange, search } = await openCatalog();

    await user.type(search, 'mono');
    await user.keyboard('{ArrowDown}');
    const active = search.getAttribute('aria-activedescendant') ?? '';
    expect(document.getElementById(active)).toBe(options()[1]);
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('fontHeading', expect.stringMatching(/mono/i));
    expect(options()).toHaveLength(0);
    expect(document.activeElement).toBe(heading());
  });

  it('closes with Escape without choosing', async () => {
    const { user, onChange } = await openCatalog();

    await user.keyboard('{Escape}');

    expect(onChange).not.toHaveBeenCalled();
    expect(options()).toHaveLength(0);
    expect(document.activeElement).toBe(heading());
  });

  it('refuses a font without latin-ext on a Polish site and says why', async () => {
    const { user, onChange, search } = await openCatalog();

    await user.type(search, 'prata');
    const [prata] = options();
    await user.keyboard('{Enter}');

    expect(prata?.getAttribute('aria-disabled')).toBe('true');
    expect(prata?.textContent).toContain('Indisponível');
    expect(prata?.textContent).not.toContain('latin-ext');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('loads the preview face only when the item is seen', async () => {
    const { user, search } = await openCatalog();
    await user.type(search, 'lora');
    const name = () => options()[0]?.querySelector('span');

    expect(name()?.style.fontFamily).toBe('');
    act(revealAll);

    expect(name()?.style.fontFamily).toContain('Lora');
  });
});

describe('font warning', () => {
  const theme = { ...site.theme, fontBody: 'Satisfy' };
  const fields = (i18n: typeof site.i18n) => (
    <FontFields locale="pt-BR" theme={theme} i18n={i18n} onChange={vi.fn()} />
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
