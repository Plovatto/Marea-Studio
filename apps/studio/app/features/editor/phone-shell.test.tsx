import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { open } from './render-editor.tsx';

const widen = (width: number) => {
  Object.assign(window, { innerWidth: width });
};

beforeEach(() => {
  widen(390);
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  widen(1024);
  window.history.replaceState(null, '', '/');
});

const bar = () => screen.getByRole('navigation', { name: 'Ferramentas do editor' });
const tool = (name: string) => within(bar()).getByRole('button', { name });

describe('phone shell', () => {
  it('replaces the side tabs with a bar of five tools and a top bar', () => {
    open();
    expect(
      within(bar())
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Seções', 'Adicionar', 'Estilo', 'IA', 'Publicar']);
    expect(screen.queryByRole('separator', { name: 'Largura do painel' })).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
    const top = screen.getByRole('banner', { name: 'Barra do site' });
    expect(within(top).getByRole('heading', { name: 'Loja' })).toBeTruthy();
    expect(within(top).getByRole('button', { name: 'Desfazer' })).toHaveProperty('disabled', true);
    expect(within(top).getByRole('button', { name: 'Refazer' })).toHaveProperty('disabled', true);
  });

  it('opens a sheet that traps focus, closes with Escape and gives focus back', async () => {
    const user = open();
    await user.click(tool('Seções'));
    const dialog = screen.getByRole('dialog', { name: 'Seções' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(bar().closest('[inert]')).not.toBeNull();
    expect(window.location.hash).toBe('#sheet');
    expect(within(dialog).getAllByRole('listitem').length).toBeGreaterThan(0);

    const last = Array.from(dialog.querySelectorAll<HTMLElement>('button')).at(-1);
    act(() => {
      last?.focus();
    });
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Seções' })).toBeNull();
    expect(document.activeElement).toBe(tool('Seções'));
    expect(bar().closest('[inert]')).toBeNull();
  });

  it('closes on the back button and on the close button', async () => {
    const user = open();
    await user.click(tool('Estilo'));
    expect(screen.getByRole('dialog', { name: 'Estilo' })).toBeTruthy();
    act(() => {
      fireEvent(window, new PopStateEvent('popstate'));
    });
    expect(screen.queryByRole('dialog', { name: 'Estilo' })).toBeNull();

    await user.click(tool('IA'));
    const dialog = screen.getByRole('dialog', { name: 'IA' });
    await user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog', { name: 'IA' })).toBeNull();
  });

  it('keeps the publish controls mounted while their sheet is closed', async () => {
    const user = open();
    expect(screen.getByRole('dialog', { name: 'Publicar', hidden: true })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Publicar' })).toBeNull();
    await user.click(tool('Publicar'));
    const dialog = screen.getByRole('dialog', { name: 'Publicar' });
    expect(within(dialog).getByRole('button', { name: 'Publicar' })).toBeTruthy();
  });

  it('splits the add sheet into elements and apps', async () => {
    const user = open();
    await user.click(tool('Adicionar'));
    const dialog = screen.getByRole('dialog', { name: 'Adicionar' });
    await user.click(within(dialog).getByRole('radio', { name: 'Apps' }));
    expect(within(dialog).getByRole('radio', { name: 'Apps' })).toHaveProperty('checked', true);
  });

  it('shows the page as visitors see it and goes back to editing', async () => {
    const user = open();
    const top = screen.getByRole('banner', { name: 'Barra do site' });
    await user.click(within(top).getByRole('button', { name: 'Visualizar' }));
    expect(screen.getByTestId('preview-frame').hasAttribute('inert')).toBe(true);
    expect(screen.queryByRole('navigation', { name: 'Ferramentas do editor' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Voltar a editar' }));
    expect(screen.getByTestId('frame')).toBeTruthy();
    expect(bar()).toBeTruthy();
  });

  it('opens the settings of the selected section in a sheet', async () => {
    const user = open();
    expect(screen.queryByRole('button', { name: 'Ajustes' })).toBeNull();
    await user.click(tool('Seções'));
    const dialog = screen.getByRole('dialog', { name: 'Seções' });
    const first = within(dialog).getAllByRole('listitem')[0];
    await user.click(within(first ?? dialog).getAllByRole('button')[0] ?? dialog);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Ajustes' }));
    expect(
      screen.getByRole('dialog', { name: 'Ajustes' }).querySelector('aside[data-inspector]'),
    ).not.toBeNull();
  });
});

describe('desktop layout', () => {
  it('keeps the side tabs from 1024 px up', () => {
    widen(1024);
    open();
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Ferramentas do editor' })).toBeNull();
  });
});
