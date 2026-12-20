import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { expectConflictNotice, found, open, openWithConflict } from './render-editor.tsx';

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const names = () => rows().map((row) => row.querySelector('button')?.textContent);
const row = (index: number) => within(found(rows()[index]));
const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;

afterEach(cleanup);

describe('section reordering', () => {
  it('moves with the buttons and announces the new position', async () => {
    const user = open();

    await user.click(row(0).getByRole('button', { name: 'Mover para baixo' }));

    expect(names().slice(0, 2)).toEqual(['Benefícios', 'Topo']);
    expect(announced()).toBe('Seção Topo movida para a posição 2 de 6.');
  });

  it('moves the selected section with Alt+Arrow', async () => {
    const user = open();

    await user.click(row(1).getByRole('button', { name: 'Benefícios' }));
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');

    expect(names()[0]).toBe('Benefícios');
    expect(announced()).toBe('Seção Benefícios movida para a posição 1 de 6.');
  });

  it('disables the moves past the ends', () => {
    open();

    expect(row(0).getByRole('button', { name: 'Mover para cima' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(row(5).getByRole('button', { name: 'Mover para baixo' })).toHaveProperty(
      'disabled',
      true,
    );
  });
});

describe('editor', () => {
  it('removes a section and brings it back with Ctrl+Z and Ctrl+Y', async () => {
    const user = open();

    await user.click(row(0).getByRole('button', { name: 'Remover' }));
    expect(rows()).toHaveLength(5);
    await user.keyboard('{Control>}z{/Control}');
    expect(rows()).toHaveLength(6);
    await user.keyboard('{Control>}y{/Control}');
    expect(rows()).toHaveLength(5);
  });

  it('adds a section below the selected one', async () => {
    const user = open();

    await user.click(row(0).getByRole('button', { name: 'Topo' }));
    await user.selectOptions(screen.getByLabelText('Adicionar seção'), 'faq');

    expect(rows()).toHaveLength(7);
    expect(names()[1]).toBe('Perguntas');
  });

  it('selects from the preview without following links, and deselects with Esc', async () => {
    const user = open();
    const canvas = screen.getByTestId('canvas');
    const pressed = () => row(0).getByRole('button', { name: 'Topo' }).getAttribute('aria-pressed');

    await user.click(found(canvas.querySelector('section.mb-section')));
    expect(pressed()).toBe('true');
    await user.keyboard('{Escape}');
    expect(pressed()).toBe('false');
  });

  it('keeps the old name when the new one is blank', async () => {
    const user = open();
    await user.click(row(0).getByRole('button', { name: 'Topo' }));
    const field = screen.getByLabelText('Nome da seção');

    await user.clear(field);
    await user.tab();

    expect(names()[0]).toBe('Topo');
  });

  it('shows the conflict notice with a reload button', async () => {
    await openWithConflict();

    expectConflictNotice();
  });
});

describe('inspector', () => {
  const panel = () => within(found(document.querySelectorAll('aside')[1]));
  const items = () => panel().getAllByRole('listitem');
  const item = (index: number) => within(found(items()[index]));

  async function select() {
    const user = open();
    await user.click(row(1).getByRole('button', { name: 'Benefícios' }));
    return user;
  }

  async function selectItems() {
    const user = await select();
    await user.click(screen.getByRole('tab', { name: 'Itens' }));
    return user;
  }

  it('updates the preview while typing', async () => {
    const user = await select();
    const title = found(panel().getAllByLabelText('Título')[0]);

    await user.clear(title);
    await user.type(title, 'Por que nós');

    await waitFor(() => {
      expect(within(screen.getByTestId('canvas')).getByText('Por que nós')).toBeTruthy();
    });
  });

  it('puts the typed text on the page as soon as the field is left', async () => {
    const user = await select();
    const title = found(panel().getAllByLabelText('Título')[0]) as HTMLInputElement;

    await user.clear(title);
    await user.type(title, 'Já');
    await user.tab();

    expect(within(screen.getByTestId('canvas')).getByText('Já')).toBeTruthy();
    expect(title.value).toBe('Já');
  });

  it('keeps the whole typed text as one undo step', async () => {
    const user = await select();
    const title = found(panel().getAllByLabelText('Título')[0]) as HTMLInputElement;
    const before = title.value;

    await user.type(title, ' já');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(found(panel().getAllByLabelText('Título')[0])).toHaveProperty('value', before);
  });

  it('shows why a required field is invalid', async () => {
    const user = await selectItems();

    await user.clear(item(0).getByLabelText('Título'));

    expect(item(0).getByText('Preencha este campo.')).toBeTruthy();
  });

  it('adds, removes and moves items, with undo', async () => {
    const user = await selectItems();

    await user.click(panel().getByRole('button', { name: 'Adicionar item' }));
    expect(items()).toHaveLength(4);
    await user.click(item(3).getByRole('button', { name: 'Remover item' }));
    expect(items()).toHaveLength(3);
    await user.click(item(0).getByRole('button', { name: 'Mover para baixo' }));
    expect(announced()).toContain('movido para a posição 2 de 3.');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(items()).toHaveLength(4);
  });

  it('moves an item with Alt+Arrow without moving the section', async () => {
    const user = await selectItems();

    await user.click(item(1).getByLabelText('Título'));
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');

    expect(announced()).toContain('movido para a posição 1 de 3.');
    expect(names()[1]).toBe('Benefícios');
  });

  it('disables removing the last item and says why', async () => {
    const user = await selectItems();

    await user.click(item(0).getByRole('button', { name: 'Remover item' }));
    await user.click(item(0).getByRole('button', { name: 'Remover item' }));

    expect(item(0).getByRole('button', { name: 'Remover item' })).toHaveProperty('disabled', true);
    expect(panel().getByText('Mínimo de itens: 1.')).toBeTruthy();
  });
});
