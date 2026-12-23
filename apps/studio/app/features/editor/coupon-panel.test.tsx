import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from './render-editor.tsx';

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const codeField = () => screen.getByLabelText<HTMLInputElement>('Código do cupom');
const popup = () => document.querySelector<HTMLElement>('.mb-coupon');
const codeShown = () => popup()?.querySelector('.mb-coupon-code')?.textContent;
const complaint = () => screen.queryByText(/Código inválido/);
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function openCoupon() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Cupom de desconto' }));
  return user;
}

async function turnOn() {
  const user = await openCoupon();
  await user.click(switchOf());
  return user;
}

describe('coupon app card and switch', () => {
  it('is listed as off with its own page and three steps', async () => {
    const user = await openCoupon();

    expect(screen.getByRole('heading', { name: 'Cupom de desconto' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByLabelText('Código do cupom')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Cupom de desconto')).toBeTruthy();
  });

  it('turns on with 10 percent, the 5 second trigger and no code, so nothing is drawn yet', async () => {
    await turnOn();

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(radio('10%').checked).toBe(true);
    expect(radio('Depois de 5 segundos').checked).toBe(true);
    expect(codeField().value).toBe('');
    expect(screen.getByText('Sem o código, o cupom não aparece no site.')).toBeTruthy();
    expect(popup()).toBeNull();
  });

  it('says that the coupon only shows the code and does not apply the discount', async () => {
    await turnOn();

    expect(screen.getByText(/nada aplica o desconto sozinho/)).toBeTruthy();
  });

  it('takes the coupon out of the page on undo and brings it back on redo', async () => {
    const user = await turnOn();
    fireEvent.change(codeField(), { target: { value: 'WELCOME10' } });

    expect(popup()).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(popup()).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Refazer' }));

    expect(codeShown()).toBe('WELCOME10');
  });
});

describe('coupon code field', () => {
  it('saves what is typed trimmed and in capitals, and draws it in the page', async () => {
    await turnOn();
    fireEvent.change(codeField(), { target: { value: '  welcome-10 ' } });

    expect(complaint()).toBeNull();
    expect(codeShown()).toBe('WELCOME-10');
    expect(screen.queryByText('Sem o código, o cupom não aparece no site.')).toBeNull();

    fireEvent.blur(codeField());

    expect(codeField().value).toBe('WELCOME-10');
  });

  it.each(['ab', 'WEL COME', 'ÉCOLE', '-ABC', 'ABC-', 'ABC_1', 'ABC!', 'A'.repeat(21)])(
    'refuses %j, shows the error and saves nothing',
    async (typed) => {
      await turnOn();
      fireEvent.change(codeField(), { target: { value: typed } });

      expect(complaint()).toBeTruthy();
      expect(codeField().getAttribute('aria-invalid')).toBe('true');
      expect(popup()).toBeNull();
    },
  );

  it('accepts the shortest and the longest code', async () => {
    await turnOn();
    fireEvent.change(codeField(), { target: { value: 'abc' } });

    expect(codeShown()).toBe('ABC');
    fireEvent.change(codeField(), { target: { value: 'a'.repeat(20) } });

    expect(codeShown()).toBe('A'.repeat(20));
    expect(complaint()).toBeNull();
  });

  it('keeps the last good code while a wrong one is typed over it', async () => {
    const user = await turnOn();
    await user.type(codeField(), 'save10');
    await user.type(codeField(), '!');

    expect(complaint()).toBeTruthy();
    expect(codeShown()).toBe('SAVE10');

    await user.type(codeField(), '{Backspace}');

    expect(complaint()).toBeNull();
    expect(codeShown()).toBe('SAVE10');
  });

  it('takes the coupon out of the page again when the code is cleared', async () => {
    await turnOn();
    fireEvent.change(codeField(), { target: { value: 'SAVE10' } });
    fireEvent.change(codeField(), { target: { value: '' } });

    expect(popup()).toBeNull();
    expect(screen.getByText('Sem o código, o cupom não aparece no site.')).toBeTruthy();
  });
});

describe('coupon discount and trigger', () => {
  it('offers exactly 5, 10, 15 and 20 percent', async () => {
    await turnOn();

    for (const name of ['5%', '10%', '15%', '20%']) expect(radio(name)).toBeTruthy();
    expect(screen.queryByRole('radio', { name: '25%' })).toBeNull();
  });

  it('changes the discount shown in the page and undoes it', async () => {
    const user = await turnOn();
    fireEvent.change(codeField(), { target: { value: 'SAVE10' } });
    await user.click(radio('20%'));

    expect(radio('20%').checked).toBe(true);
    expect(popup()?.textContent).toContain('20% de desconto');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(radio('10%').checked).toBe(true);
    expect(popup()?.textContent).toContain('10% de desconto');
  });

  it('offers the three triggers and keeps the one picked', async () => {
    const user = await turnOn();
    await user.click(radio('Ao sair da página'));

    expect(radio('Ao sair da página').checked).toBe(true);
    await user.click(radio('No meio da página'));

    expect(radio('No meio da página').checked).toBe(true);
    expect(radio('Depois de 5 segundos').checked).toBe(false);
    expect(
      screen.getByText(/no celular, aparece quando a pessoa rola até o meio da página/),
    ).toBeTruthy();
  });

  it('keeps the settings when turned off and on again', async () => {
    const user = await turnOn();
    await user.click(radio('15%'));
    await user.click(radio('No meio da página'));
    fireEvent.change(codeField(), { target: { value: 'SAVE15' } });
    await user.click(switchOf());

    expect(popup()).toBeNull();
    await user.click(switchOf());

    expect(found(popup()).textContent).toContain('SAVE15');
    expect(radio('15%').checked).toBe(true);
    expect(radio('No meio da página').checked).toBe(true);
    expect(codeField().value).toBe('SAVE15');
  });
});
