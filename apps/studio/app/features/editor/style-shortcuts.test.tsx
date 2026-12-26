import { siteSchema, type Site } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeSection } from './ops.ts';
import { found, open, site } from './render-editor.tsx';

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');

const art = {
  tag: 'svg',
  attrs: { viewBox: '0 0 10 10', fill: 'none' },
  children: [{ tag: 'circle', attrs: { cx: 5, cy: 5, r: 4, fill: 'accent' } }],
};

const drawing = (id: string, anchor: string) => ({
  id,
  anchor,
  size: 30,
  rotation: 0,
  opacity: 10,
  art,
});

const decorated = (): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section, index) =>
      index === 0
        ? {
            ...section,
            decorations: [drawing('deco000001', 'corner-tl'), drawing('deco000002', 'edge-top')],
          }
        : section,
    ),
  });

const selectedId = () => document.querySelector('section[data-selected]')?.id;

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

describe('shortcut from Appearance to the Style tab', () => {
  it('opens the Style tab of the first visible section when none is selected', async () => {
    const user = open({ locale: 'pt-BR' });
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));
    await user.click(button('Abrir a aba Estilo de uma seção'));

    expect(screen.getByRole('tab', { name: 'Estilo' }).getAttribute('aria-selected')).toBe('true');
    expect(selectedId()).toBe(site.sections[0]?.id);
  });

  it('opens the Style tab of the selected section', async () => {
    const user = open({ locale: 'pt-BR' });
    const second = found(rows()[1]);
    await user.click(within(second).getAllByRole('button')[0] ?? document.body);
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));
    await user.click(button('Abrir a aba Estilo de uma seção'));

    expect(screen.getByRole('tab', { name: 'Estilo' }).getAttribute('aria-selected')).toBe('true');
    expect(selectedId()).toBe(site.sections[1]?.id);
  });

  it('is disabled and says why when the page has no section', async () => {
    const empty = site.sections.reduce((next, section) => removeSection(next, section.id), site);
    const user = open({ locale: 'pt-BR', site: empty });
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));

    expect(button('Abrir a aba Estilo de uma seção').getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Adicione uma seção para poder estilizá-la.')).toBeTruthy();
  });
});

describe('duplicating a section', () => {
  it('adds a copy right below, selects it and undoes in one step', async () => {
    const user = open({ locale: 'pt-BR' });
    const before = rows().length;
    await user.click(within(found(rows()[0])).getByRole('button', { name: 'Duplicar' }));

    expect(rows()).toHaveLength(before + 1);
    expect(rows()[1]?.className).toContain('border-action');
    await user.click(button('Desfazer'));
    expect(rows()).toHaveLength(before);
  });
});

describe('managing drawings by hand', () => {
  async function openDrawings() {
    const user = open({ locale: 'pt-BR', site: decorated() });
    await user.click(within(found(rows()[0])).getAllByRole('button')[0] ?? document.body);
    await user.click(screen.getByRole('tab', { name: 'Estilo' }));
    await user.click(button('Desenhos'));
    return user;
  }

  const names = () =>
    screen
      .getAllByRole('listitem')
      .map((item) => item.firstElementChild?.textContent ?? '')
      .filter((text) => text.startsWith('Desenho '));

  it('lists the drawings in the order they are stacked', async () => {
    await openDrawings();

    expect(names()).toEqual(['Desenho 1: Canto superior esquerdo', 'Desenho 2: Borda de cima']);
  });

  it('moves a drawing down, announces it and keeps the first one from moving up', async () => {
    const user = await openDrawings();

    expect(
      button('Mover para cima: Desenho 1: Canto superior esquerdo').getAttribute('aria-disabled'),
    ).toBe('true');
    await user.click(button('Mover para baixo: Desenho 1: Canto superior esquerdo'));

    expect(names()[0]).toBe('Desenho 1: Borda de cima');
    expect(
      screen.getAllByRole('status').some((status) => status.textContent.includes('posição 2 de 2')),
    ).toBe(true);
  });

  it('removes a drawing, announces it and undoes the removal', async () => {
    const user = await openDrawings();

    await user.click(button('Remover: Desenho 2: Borda de cima'));
    expect(names()).toEqual(['Desenho 1: Canto superior esquerdo']);
    expect(
      screen
        .getAllByRole('status')
        .some((status) => status.textContent.includes('Desenho 2: Borda de cima removido')),
    ).toBe(true);

    await user.click(button('Desfazer'));
    expect(names()).toHaveLength(2);
  });

  it('puts focus on the previous drawing, then on the panel when the list is empty', async () => {
    const user = await openDrawings();

    await user.click(button('Remover: Desenho 2: Borda de cima'));
    expect(document.activeElement).toBe(button('Remover: Desenho 1: Canto superior esquerdo'));

    await user.click(button('Remover: Desenho 1: Canto superior esquerdo'));
    expect(
      screen.getByText('Esta seção não tem desenhos. O assistente pode adicionar.'),
    ).toBeTruthy();
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement?.closest('section')).not.toBeNull();
  });

  it('moves focus to the next drawing after removing one in the middle of the list', async () => {
    const user = await openDrawings();

    await user.click(button('Remover: Desenho 1: Canto superior esquerdo'));
    expect(document.activeElement).toBe(button('Remover: Desenho 1: Borda de cima'));
  });

  it('gives every action a touch target of at least 44 px', async () => {
    await openDrawings();

    for (const name of [
      'Mover para cima: Desenho 1: Canto superior esquerdo',
      'Mover para baixo: Desenho 1: Canto superior esquerdo',
      'Remover: Desenho 1: Canto superior esquerdo',
    ]) {
      expect(button(name).className).toContain('min-h-11');
      expect(button(name).className).toContain('min-w-11');
    }
  });
});
