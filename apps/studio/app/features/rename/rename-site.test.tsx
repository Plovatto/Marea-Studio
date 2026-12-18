import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rename } from './rename.ts';
import { RenameSite } from './index.ts';

afterEach(cleanup);

const open = (rename: Rename, name = 'Loja') => {
  const user = userEvent.setup();
  render(<RenameSite locale="pt-BR" name={name} rename={rename} />);
  return user;
};

const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Nome do site' });

describe('rename site', () => {
  it('renames with the keyboard, announces it and returns focus', async () => {
    const rename = vi.fn<Rename>((name) => Promise.resolve({ type: 'renamed', name }));
    const user = open(rename);

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    expect(document.activeElement).toBe(field());
    await user.clear(field());
    await user.type(field(), 'Café ☕{Enter}');

    expect(rename).toHaveBeenCalledExactlyOnceWith('Café ☕');
    expect(screen.getByText('Café ☕')).toBeTruthy();
    expect(screen.getByText('Nome atualizado.').closest('[aria-live]')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Renomear' }));
  });

  it('does not take focus on mount', () => {
    const rename = vi.fn<Rename>();
    render(
      <>
        <RenameSite locale="pt-BR" name="A" rename={rename} />
        <RenameSite locale="pt-BR" name="B" rename={rename} />
      </>,
    );

    expect(document.activeElement).toBe(document.body);
  });

  it('cancels with Escape and with the button without sending', async () => {
    const rename = vi.fn<Rename>();
    const user = open(rename);

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    await user.type(field(), ' nova{Escape}');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('Loja')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(rename).not.toHaveBeenCalled();
  });

  it('does not send an empty name or the same name', async () => {
    const rename = vi.fn<Rename>();
    const user = open(rename);

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    await user.clear(field());
    await user.type(field(), '   {Enter}');
    expect(screen.getByText('Informe um nome com até 60 caracteres.')).toBeTruthy();

    await user.clear(field());
    await user.type(field(), 'Loja{Enter}');
    expect(rename).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('keeps the form open and shows the translated refusal', async () => {
    const rename = vi.fn<Rename>(() =>
      Promise.resolve({ type: 'refused', error: 'site.not_found' }),
    );
    const user = open(rename);

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    await user.type(field(), ' 2{Enter}');

    expect(screen.getByRole('alert').textContent).toBe('Este site não existe.');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().value).toBe('Loja 2');
  });

  it('limits the field to the name length', async () => {
    const user = open(vi.fn<Rename>());
    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    expect(field().maxLength).toBe(60);
  });
});
