import { LIMITS } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open, site } from './render-editor.tsx';

const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const textbox = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });
const links = () => screen.queryAllByRole('listitem', { name: /^Link \d+$/ });
const canvasNav = () => document.querySelector('[data-testid="canvas"] nav')?.textContent ?? '';

async function openMenu(tab?: string) {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Menu' }));
  if (tab) await user.click(screen.getByRole('tab', { name: tab }));
  return user;
}

afterEach(cleanup);

describe('menu tabs', () => {
  it('offers the five groups of fields with accessible names', async () => {
    await openMenu();

    const names = within(screen.getByRole('tablist', { name: 'Seções do menu' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);

    expect(names).toEqual(['Textos', 'Links', 'Visual', 'Logo', 'Faixa de aviso']);
  });

  it('moves between the groups with the arrow keys', async () => {
    const user = await openMenu('Links');

    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('tab', { name: 'Visual' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('menu texts', () => {
  it('edits the brand and undoes the whole edit at once', async () => {
    const user = await openMenu();
    const brand = textbox('Nome no menu');

    await user.clear(brand);
    await user.type(brand, 'Café ☕');
    await user.tab();
    expect(canvasNav()).toContain('Café ☕');
    await user.click(undo());

    expect(textbox('Nome no menu').value).toBe(site.nav.brand);
  });

  it('shows an error and keeps the saved brand when it is empty or too long', async () => {
    const user = await openMenu();
    const brand = textbox('Nome no menu');

    await user.clear(brand);
    expect(brand.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Preencha este campo.')).toBeTruthy();
    await user.type(brand, 'a'.repeat(LIMITS.brand + 1));
    expect(screen.getByText(`Use no máximo ${String(LIMITS.brand)} caracteres.`)).toBeTruthy();
    await user.tab();

    expect(textbox('Nome no menu').value).toBe('a'.repeat(LIMITS.brand));
  });

  it('chooses the button target among the sections', async () => {
    const user = await openMenu();
    const target = screen.getByRole('combobox', { name: 'O botão leva para' });

    expect(within(target).getAllByRole('option')).toHaveLength(site.sections.length + 1);
    await user.selectOptions(target, 'Benefícios');

    expect(target).toHaveProperty('value', 'benefits01');
    await user.selectOptions(target, 'Nenhuma seção');
    expect(target).toHaveProperty('value', '');
  });
});

describe('menu links', () => {
  it('adds up to the limit, announces it and explains the limit', async () => {
    const user = await openMenu('Links');
    const add = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Adicionar link' });

    while (links().length < LIMITS.navLinks) await user.click(add());

    expect(announced()).toBe('Link adicionado.');
    expect(add().disabled).toBe(true);
    expect(
      screen.getByText(`O menu já tem ${String(LIMITS.navLinks)} links, o limite.`),
    ).toBeTruthy();
  });

  it('removes a link, announces it and undoes the removal', async () => {
    const user = await openMenu('Links');

    await user.click(screen.getByRole('button', { name: 'Remover link' }));
    expect(screen.getByText('O menu não tem links.')).toBeTruthy();
    expect(announced()).toContain('removido');
    await user.click(undo());

    expect(links().length).toBeGreaterThan(0);
  });

  it('reorders with the buttons and announces the position', async () => {
    const user = await openMenu('Links');
    await user.click(screen.getByRole('button', { name: 'Adicionar link' }));

    const second = within(screen.getByRole('listitem', { name: 'Link 2' }));
    await user.click(second.getByRole('button', { name: 'Mover para cima' }));

    expect(announced()).toBe('Link Novo link movido para a posição 1 de 2.');
    expect(
      within(screen.getByRole('listitem', { name: 'Link 1' })).getByRole('textbox'),
    ).toHaveProperty('value', 'Novo link');
  });

  it('edits the text and the target of a link', async () => {
    const user = await openMenu('Links');
    const item = within(screen.getByRole('listitem', { name: 'Link 1' }));

    await user.clear(item.getByRole('textbox', { name: 'Texto do link' }));
    await user.type(item.getByRole('textbox', { name: 'Texto do link' }), 'Dúvidas');
    await user.selectOptions(item.getByRole('combobox', { name: 'Leva para' }), 'Topo');
    await user.click(screen.getByRole('tab', { name: 'Textos' }));

    expect(canvasNav()).toContain('Dúvidas');
  });

  it('keeps the panel consistent when a targeted section is removed and restored', async () => {
    const user = open();
    const target = site.nav.links[0]?.targetSectionId;
    const index = site.sections.findIndex((section) => section.id === target);
    const rows = within(found(document.querySelector('aside'))).getAllByRole('listitem');

    await user.click(within(found(rows[index])).getByRole('button', { name: 'Remover' }));
    await user.click(screen.getByRole('tab', { name: 'Menu' }));
    await user.click(screen.getByRole('tab', { name: 'Links' }));
    expect(screen.getByText('O menu não tem links.')).toBeTruthy();
    await user.click(undo());

    expect(screen.getByRole('combobox', { name: 'Leva para' })).toHaveProperty('value', target);
  });
});

describe('social links', () => {
  it('accepts a profile address and shows an error for another host', async () => {
    const user = await openMenu('Links');
    const instagram = textbox('Instagram: endereço do perfil');

    await user.type(instagram, 'https://example.com/loja');
    expect(instagram.getAttribute('aria-invalid')).toBe('true');
    await user.clear(instagram);
    await user.type(instagram, 'https://instagram.com/loja');

    expect(instagram.getAttribute('aria-invalid')).toBeNull();
    await user.tab();
    expect(textbox('Instagram: endereço do perfil').value).toBe('https://instagram.com/loja');
  });
});

describe('menu look', () => {
  it('chooses layout, style, height, link style and phone mode', async () => {
    const user = await openMenu('Visual');

    await user.click(screen.getByRole('radio', { name: 'Logo no meio' }));
    await user.click(screen.getByRole('radio', { name: 'Flutuante' }));
    await user.click(screen.getByRole('radio', { name: 'Alto' }));
    await user.click(screen.getByRole('radio', { name: 'MAIÚSCULAS' }));
    await user.click(screen.getByRole('radio', { name: 'Links à mostra' }));

    for (const name of ['Logo no meio', 'Flutuante', 'Alto', 'MAIÚSCULAS', 'Links à mostra']) {
      expect(screen.getByRole<HTMLInputElement>('radio', { name }).checked).toBe(true);
    }
    await user.click(undo());
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Links à mostra' }).checked).toBe(
      false,
    );
  });

  it('toggles the button and the sticky menu', async () => {
    const user = await openMenu('Visual');
    const sticky = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Fica preso no topo' });

    await user.click(sticky);

    expect(sticky.checked).toBe(false);
  });
});

describe('menu logo', () => {
  it('shows the icons only for an icon logo and switches the type', async () => {
    const user = await openMenu('Logo');

    expect(screen.getByRole('radio', { name: 'Estrela' })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Estrela' }));
    await user.click(screen.getByRole('radio', { name: 'Nome com bolinha' }));

    expect(screen.queryByRole('radio', { name: 'Estrela' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Imagem do logo' })).toBeNull();
  });

  it('chooses the logo size and font', async () => {
    const user = await openMenu('Logo');

    await user.click(screen.getByRole('radio', { name: 'À mão' }));
    await user.click(screen.getByRole('radio', { name: 'Grande' }));

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'À mão' }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Grande' }).checked).toBe(true);
  });
});

describe('notice bar', () => {
  it('cannot be turned on without text and then works with it', async () => {
    const user = await openMenu('Faixa de aviso');
    const on = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Mostrar faixa de aviso' });

    await user.click(on);
    expect(on.checked).toBe(false);
    expect(screen.getByText('Escreva o texto da faixa para ligá-la.')).toBeTruthy();
    await user.type(textbox('Texto da faixa'), 'Frete grátis');
    await user.click(on);

    expect(on.checked).toBe(true);
  });

  it('refuses to clear the text while on and picks a colour from the list', async () => {
    const user = await openMenu('Faixa de aviso');
    await user.type(textbox('Texto da faixa'), 'Oi');
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar faixa de aviso' }));

    await user.clear(textbox('Texto da faixa'));
    expect(textbox('Texto da faixa').getAttribute('aria-invalid')).toBe('true');
    await user.tab();
    expect(textbox('Texto da faixa').value).toBe('Oi');

    await user.click(screen.getByRole('radio', { name: 'Escura' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Escura' }).checked).toBe(true);
    await user.click(screen.getByRole('checkbox', { name: 'Texto correndo' }));
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Texto correndo' }).checked).toBe(
      true,
    );
  });
});
