import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from './render-editor.tsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const linkOf = () =>
  screen.getByLabelText<HTMLInputElement>('Endereço da política de privacidade (opcional)');
const notice = () => document.querySelector<HTMLElement>('.mb-notice');
const privacyLink = () => document.querySelector<HTMLAnchorElement>('.mb-notice a');
const complaint = () => screen.queryByText(/Endereço inválido/);

async function openNotice() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Aviso de cookies' }));
  return user;
}

async function turnOn() {
  const user = await openNotice();
  await user.click(switchOf());
  return user;
}

describe('cookie notice app card and switch', () => {
  it('is listed as off with its own page and three steps', async () => {
    const user = await openNotice();

    expect(screen.getByRole('heading', { name: 'Aviso de cookies' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByLabelText('Onde aparece')).toBeNull();
    expect(notice()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Aviso de cookies')).toBeTruthy();
  });

  it('turns on as a bar without a link, drawn in the page with a button that does nothing here', async () => {
    const user = await turnOn();

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Barra' }).checked).toBe(true);
    expect(linkOf().value).toBe('');
    expect(screen.getByText('Sem o endereço, o aviso mostra só o texto e o botão.')).toBeTruthy();
    expect(notice()?.getAttribute('data-position')).toBe('bar');
    expect(privacyLink()).toBeNull();

    const button = within(found(notice())).getByRole<HTMLButtonElement>('button', {
      name: 'Entendi',
    });
    expect(button.disabled).toBe(true);
    await user.click(button);

    expect(notice()).not.toBeNull();
    expect(localStorage.getItem('marea.overlay.v1.cookie_notice')).toBeNull();
  });

  it('takes the notice out of the page on undo and brings it back on redo', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(notice()).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Refazer' }));

    expect(notice()).not.toBeNull();
  });
});

describe('cookie notice settings', () => {
  it('moves the notice to the corner and undoes it', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('radio', { name: 'Caixa no canto' }));

    expect(notice()?.getAttribute('data-position')).toBe('corner');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(notice()?.getAttribute('data-position')).toBe('bar');
  });

  it('draws the privacy link as it is typed, in one undo step', async () => {
    const user = await turnOn();
    await user.type(linkOf(), 'https://example.com/privacidade');
    fireEvent.blur(linkOf());

    expect(privacyLink()?.getAttribute('href')).toBe('https://example.com/privacidade');
    expect(privacyLink()?.textContent).toBe('Política de privacidade');
    expect(screen.queryByText('Sem o endereço, o aviso mostra só o texto e o botão.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(privacyLink()).toBeNull();
    expect(linkOf().value).toBe('');
  });

  it.each([
    'http://example.com/privacidade',
    'javascript:alert(1)',
    'data:text/html,oi',
    'https://user:senha@example.com/',
    'https://example.com/a"b',
    'https://localhost/privacidade',
    'example.com',
  ])('refuses %s, shows the error and saves nothing', async (typed) => {
    await turnOn();
    fireEvent.change(linkOf(), { target: { value: typed } });

    expect(complaint()).toBeTruthy();
    expect(linkOf().getAttribute('aria-invalid')).toBe('true');
    expect(privacyLink()).toBeNull();
  });

  it('keeps the last good link while a wrong one is typed over it', async () => {
    const user = await turnOn();
    await user.type(linkOf(), 'https://example.com/privacidade');
    await user.type(linkOf(), '"');

    expect(complaint()).toBeTruthy();
    expect(privacyLink()?.getAttribute('href')).toBe('https://example.com/privacidade');

    await user.type(linkOf(), '{Backspace}');

    expect(complaint()).toBeNull();
    expect(linkOf().value).toBe('https://example.com/privacidade');
  });

  it('accepts an address at the length limit and refuses one over it', async () => {
    await turnOn();
    const edge = `https://example.com/${'a'.repeat(200 - 'https://example.com/'.length)}`;
    fireEvent.change(linkOf(), { target: { value: `${edge}a` } });

    expect(complaint()).toBeTruthy();
    fireEvent.change(linkOf(), { target: { value: edge } });

    expect(complaint()).toBeNull();
    expect(privacyLink()?.getAttribute('href')).toBe(edge);
  });

  it('keeps the settings when turned off and on again', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('radio', { name: 'Caixa no canto' }));
    fireEvent.change(linkOf(), { target: { value: 'https://example.com/privacidade' } });
    await user.click(switchOf());

    expect(notice()).toBeNull();
    await user.click(switchOf());

    expect(notice()?.getAttribute('data-position')).toBe('corner');
    expect(linkOf().value).toBe('https://example.com/privacidade');
  });
});
