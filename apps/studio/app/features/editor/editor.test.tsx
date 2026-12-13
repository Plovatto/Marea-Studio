import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Editor } from './index.ts';
import { defaultSite } from '../../sites/default-site.ts';

const site = defaultSite('Loja', 'pt-BR');

function found<T extends Element>(element: T | null | undefined): T {
  if (!element) throw new Error('element not found');
  return element;
}

function open() {
  render(
    <Editor
      locale="pt-BR"
      name="Loja"
      site={site}
      rev={1}
      send={() => Promise.resolve({ type: 'saved', rev: 2 })}
    />,
  );
  return userEvent.setup();
}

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
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <Editor
        locale="en"
        name="Loja"
        site={site}
        rev={1}
        send={() => Promise.resolve({ type: 'conflict' })}
      />,
    );
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await user.click(row(0).getByRole('button', { name: 'Hide' }));
    await act(() => vi.advanceTimersByTimeAsync(5000));

    expect(screen.getByRole('alert').textContent).toContain('saved in another tab');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    vi.useRealTimers();
  });
});
