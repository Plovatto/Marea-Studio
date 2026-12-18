import { LIMITS } from '@marea/schema';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EditorProps } from './editor.tsx';
import { NavLinksPanel } from './nav-links-panel.tsx';
import { NavPanel } from './nav-panel.tsx';
import { found, open, site } from './render-editor.tsx';

const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const textbox = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });
const links = () => screen.queryAllByRole('listitem', { name: /^Link \d+$/ });
const link = (position: number) =>
  within(screen.getByRole('listitem', { name: `Link ${String(position)}` }));
const header = () => document.querySelector('[data-testid="canvas"] header.mb-header');
const canvasNav = () => document.querySelector('[data-testid="canvas"] nav')?.textContent ?? '';
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const toggle = (name: string) => screen.getByRole('switch', { name });
const add = () => screen.getByRole<HTMLButtonElement>('button', { name: /Adicionar link/ });

async function openMenu(tab?: string) {
  const user = open();
  await user.click(screen.getByRole('button', { name: 'Menu do topo' }));
  if (tab) await user.click(screen.getByRole('tab', { name: tab }));
  return user;
}

afterEach(cleanup);

describe('selecting the menu', () => {
  it('opens the settings panel from the section list and closes it again', async () => {
    const user = await openMenu();

    expect(screen.getByRole('heading', { name: 'Menu do topo' })).toBeTruthy();
    expect(screen.getByText('Topo da página')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Desmarcar e fechar' }));

    expect(screen.queryByRole('heading', { name: 'Menu do topo' })).toBeNull();
  });

  it('opens when the menu is clicked in the preview', async () => {
    const user = open();

    await user.click(found(header()));

    expect(screen.getByRole('tab', { name: 'Faixa de aviso' })).toBeTruthy();
    expect(header()?.hasAttribute('data-selected')).toBe(true);
  });
});

describe('closing the menu panel', () => {
  it('returns focus to the Menu do topo row', async () => {
    const user = await openMenu();

    await user.click(screen.getByRole('button', { name: 'Desmarcar e fechar' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu do topo' }));
  });
});

describe('menu tabs', () => {
  it('keeps the header and the tab strip in one sticky block', async () => {
    await openMenu();

    const block = screen.getByRole('heading', { name: 'Menu do topo' }).closest('.sticky');

    expect(block?.contains(screen.getByRole('tablist', { name: 'Seções do menu' }))).toBe(true);
  });

  it('offers the five groups with accessible names', async () => {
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
    const brand = textbox('Nome da marca');

    await user.clear(brand);
    await user.type(brand, 'Café ☕');
    await user.tab();
    expect(canvasNav()).toContain('Café ☕');
    await user.click(undo());

    expect(textbox('Nome da marca').value).toBe(site.nav.brand);
  });

  it('shows an error and keeps the saved brand when it is empty or too long', async () => {
    const user = await openMenu();
    const brand = textbox('Nome da marca');

    await user.clear(brand);
    expect(brand.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Preencha este campo.')).toBeTruthy();
    await user.type(brand, 'a'.repeat(LIMITS.brand + 1));
    expect(screen.getByText(`Use no máximo ${String(LIMITS.brand)} caracteres.`)).toBeTruthy();
    await user.tab();

    expect(textbox('Nome da marca').value).toBe('a'.repeat(LIMITS.brand));
  });

  it('edits the button text', async () => {
    const user = await openMenu();
    const button = textbox('Texto do botão do menu');

    await user.clear(button);
    await user.type(button, 'Comprar');

    expect(canvasNav()).toContain('Comprar');
  });
});

describe('menu links', () => {
  it('adds up to the limit, announces it and explains the limit', async () => {
    const user = await openMenu('Links');

    while (links().length < LIMITS.navLinks) await user.click(add());

    expect(announced()).toBe('Link adicionado.');
    expect(add().disabled).toBe(true);
    expect(
      screen.getByText(`O menu já tem ${String(LIMITS.navLinks)} links, o limite.`),
    ).toBeTruthy();
  });

  it('removes a link, announces it, moves focus and undoes the removal', async () => {
    const user = await openMenu('Links');

    await user.click(screen.getByRole('button', { name: 'Apagar link' }));

    expect(screen.getByText('O menu não tem links.')).toBeTruthy();
    expect(announced()).toContain('removido');
    expect(document.activeElement).toBe(add());
    await user.click(undo());
    expect(links()).toHaveLength(1);
  });

  it('moves focus to the next row after a removal', async () => {
    const user = await openMenu('Links');
    await user.click(add());

    await user.click(link(1).getByRole('button', { name: 'Apagar link' }));

    expect(document.activeElement).toBe(link(1).getByRole('textbox'));
  });

  it('raises a link, announces the position and disables the first one', async () => {
    const user = await openMenu('Links');
    await user.click(add());

    expect(link(1).getByRole<HTMLButtonElement>('button', { name: 'Subir' }).disabled).toBe(true);
    await user.click(link(2).getByRole('button', { name: 'Subir' }));

    expect(announced()).toBe('Link Novo link movido para a posição 1 de 2.');
    expect(link(1).getByRole<HTMLInputElement>('textbox').value).toBe('Novo link');
  });

  it('edits the text and picks and clears the target section', async () => {
    const user = await openMenu('Links');
    const text = link(1).getByRole('textbox', { name: 'Texto do link' });

    await user.clear(text);
    await user.type(text, 'Dúvidas');
    const top = link(1).getByRole('button', { name: 'Topo' });
    await user.click(top);
    expect(top.getAttribute('aria-pressed')).toBe('true');
    await user.click(top);
    expect(top.getAttribute('aria-pressed')).toBe('false');
    await user.click(screen.getByRole('tab', { name: 'Textos' }));

    expect(canvasNav()).toContain('Dúvidas');
  });

  it('keeps the panel consistent when a targeted section is removed and restored', async () => {
    const user = open();
    const target = site.nav.links[0]?.targetSectionId;
    const index = site.sections.findIndex((section) => section.id === target);
    const rows = within(found(document.querySelector('aside'))).getAllByRole('listitem');

    await user.click(within(found(rows[index])).getByRole('button', { name: 'Remover' }));
    await user.click(screen.getByRole('button', { name: 'Menu do topo' }));
    await user.click(screen.getByRole('tab', { name: 'Links' }));
    expect(screen.getByText('O menu não tem links.')).toBeTruthy();
    await user.click(undo());

    const pressed = link(1)
      .getAllByRole('button', { pressed: true })
      .map((button) => button.textContent);
    expect(pressed).toEqual([site.sections[index]?.name]);
  });

  it('offers only visible sections as targets, keeping a hidden current target', async () => {
    const user = open();
    const hidden = site.sections[1];
    const current = site.sections[4];
    const rows = within(found(document.querySelector('aside'))).getAllByRole('listitem');
    await user.click(within(found(rows[1])).getByRole('button', { name: 'Ocultar' }));
    await user.click(within(found(rows[4])).getByRole('button', { name: 'Ocultar' }));
    await user.click(screen.getByRole('button', { name: 'Menu do topo' }));
    await user.click(screen.getByRole('tab', { name: 'Links' }));

    expect(link(1).queryByRole('button', { name: hidden?.name ?? '' })).toBeNull();
    expect(
      link(1)
        .getByRole('button', { name: current?.name ?? '' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('does not announce when the store refuses the change', () => {
    const announce = vi.fn();
    const change = vi.fn(() => false);
    render(
      <NavLinksPanel
        locale="pt-BR"
        site={site}
        change={change}
        onDone={vi.fn()}
        announce={announce}
        upload={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Apagar link' }));
    fireEvent.click(add());

    expect(change).toHaveBeenCalledTimes(2);
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('menu look', () => {
  it('chooses layout, style, height, link style and phone mode and undoes the last', async () => {
    const user = await openMenu('Visual');

    await user.click(radio('Logo no meio'));
    await user.click(radio('Flutuante'));
    await user.click(radio('Alto'));
    await user.click(radio('MAIÚSCULAS'));
    await user.click(radio('Links à mostra'));

    for (const name of ['Logo no meio', 'Flutuante', 'Alto', 'MAIÚSCULAS', 'Links à mostra']) {
      expect(radio(name).checked).toBe(true);
    }
    await user.click(undo());
    expect(radio('Links à mostra').checked).toBe(false);
  });

  it('shows the mockup hints and toggles the button and the sticky bar', async () => {
    const user = await openMenu('Visual');

    expect(screen.getByText('O botão da direita do menu')).toBeTruthy();
    expect(screen.getByText('Acompanha quando a pessoa rola')).toBeTruthy();
    expect(toggle('Fica preso no topo').getAttribute('aria-checked')).toBe('true');
    await user.click(toggle('Fica preso no topo'));
    expect(toggle('Fica preso no topo').getAttribute('aria-checked')).toBe('false');
    await user.click(toggle('Mostrar botão'));
    expect(toggle('Mostrar botão').getAttribute('aria-checked')).toBe('false');
  });

  it('does not offer hide on scroll', async () => {
    await openMenu('Visual');

    expect(screen.queryByText('Some ao descer')).toBeNull();
  });
});

describe('social links', () => {
  it('opens the fields with the switch, validates the address and clears on switch off', async () => {
    const user = await openMenu('Visual');
    expect(screen.queryByRole('textbox', { name: /Instagram/ })).toBeNull();

    await user.click(toggle('Ícones de redes sociais'));
    const instagram = textbox('Instagram: endereço do perfil');
    await user.type(instagram, 'https://example.com/loja');
    expect(instagram.getAttribute('aria-invalid')).toBe('true');
    await user.clear(instagram);
    await user.type(instagram, 'https://instagram.com/loja');
    expect(instagram.getAttribute('aria-invalid')).toBeNull();
    await user.tab();
    expect(textbox('Instagram: endereço do perfil').value).toBe('https://instagram.com/loja');

    await user.click(screen.getByRole('tab', { name: 'Logo' }));
    await user.click(screen.getByRole('tab', { name: 'Visual' }));
    expect(textbox('Instagram: endereço do perfil').value).toBe('https://instagram.com/loja');

    await user.click(toggle('Ícones de redes sociais'));
    expect(screen.queryByRole('textbox', { name: /Instagram/ })).toBeNull();
    expect(announced()).toBe('Endereços das redes sociais removidos.');
    await user.click(undo());
    expect(textbox('Instagram: endereço do perfil').value).toBe('https://instagram.com/loja');
  });

  it('keeps the fields open across tabs even before an address is typed', async () => {
    const user = await openMenu('Visual');

    await user.click(toggle('Ícones de redes sociais'));
    await user.click(screen.getByRole('tab', { name: 'Logo' }));
    await user.click(screen.getByRole('tab', { name: 'Visual' }));

    expect(textbox('Instagram: endereço do perfil').value).toBe('');
  });
});

describe('menu logo', () => {
  async function pickImageLogo(upload: EditorProps['upload']) {
    const user = open({ upload });
    await user.click(screen.getByRole('button', { name: 'Menu do topo' }));
    await user.click(screen.getByRole('tab', { name: 'Logo' }));
    await user.click(radio('Imagem do logo'));
    return user;
  }

  it('shows the icons only for an icon logo and switches the type', async () => {
    const user = await openMenu('Logo');

    await user.click(radio('Estrela'));
    expect(radio('Estrela').checked).toBe(true);
    await user.click(radio('Nome com bolinha'));

    expect(screen.queryByRole('radio', { name: 'Estrela' })).toBeNull();
  });

  it('uploads an image logo and draws it with the brand as its text', async () => {
    const key = 'sites/site-1/img/logo1234567.webp';
    const upload = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key }));
    const user = await pickImageLogo(upload);

    expect(header()?.querySelector('img')).toBeNull();
    const file = new File(['logo'], 'logo.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Enviar o arquivo do logo'), file);

    expect(upload).toHaveBeenCalledWith(file, 'logo');
    const image = found(header()?.querySelector('img'));
    expect(image.getAttribute('src')).toBe('/editar/site-1/imagens/logo1234567.webp');
    expect(image.getAttribute('alt')).toBe(site.nav.brand);
    expect(screen.getByLabelText('Trocar imagem')).toBeTruthy();
    expect(announced()).toBe('Imagem aplicada');

    await user.click(radio('Só o nome'));
    expect(header()?.querySelector('img')).toBeNull();
    await user.click(undo());
    expect(header()?.querySelector('img')).not.toBeNull();
  });

  it('keeps the logo and explains a refused upload', async () => {
    const upload = vi.fn(() =>
      Promise.resolve({ type: 'refused' as const, error: 'image.invalid' as const }),
    );
    const user = await pickImageLogo(upload);

    await user.upload(
      screen.getByLabelText('Enviar o arquivo do logo'),
      new File(['x'], 'x.png', { type: 'image/png' }),
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'Este arquivo não é uma imagem que dá para usar. Envie JPG, PNG ou WebP.',
    );
    expect(header()?.querySelector('img')).toBeNull();
    expect(radio('Imagem do logo').checked).toBe(true);
  });

  it('chooses the logo size as P, M or G and the font', async () => {
    const user = await openMenu('Logo');

    await user.click(radio('À mão'));
    await user.click(radio('G'));

    expect(radio('À mão').checked).toBe(true);
    expect(radio('G').checked).toBe(true);
  });
});

describe('notice bar', () => {
  it('shows only the switch while off and fills a default text when turned on', async () => {
    const user = await openMenu('Faixa de aviso');

    expect(screen.queryByRole('textbox', { name: 'Texto da faixa' })).toBeNull();
    expect(screen.getByText('Uma tirinha acima do menu para promoções e novidades')).toBeTruthy();
    await user.click(toggle('Mostrar faixa de aviso'));

    expect(textbox('Texto da faixa').value).not.toBe('');
    expect(toggle('Texto correndo')).toBeTruthy();
    expect(toggle('Visitante pode fechar')).toBeTruthy();
  });

  it('refuses to clear the text while on and picks a colour from the list', async () => {
    const user = await openMenu('Faixa de aviso');
    await user.click(toggle('Mostrar faixa de aviso'));
    const text = textbox('Texto da faixa');
    const before = text.value;

    await user.clear(text);
    expect(text.getAttribute('aria-invalid')).toBe('true');
    await user.tab();
    expect(textbox('Texto da faixa').value).toBe(before);

    await user.click(radio('Escura'));
    expect(radio('Escura').checked).toBe(true);
    await user.click(toggle('Texto correndo'));
    expect(toggle('Texto correndo').getAttribute('aria-checked')).toBe('true');
  });
});

describe('panel header', () => {
  it('renders on its own with the kicker and close button', () => {
    const onClose = vi.fn();
    render(
      <NavPanel
        locale="en"
        site={site}
        change={vi.fn(() => true)}
        onDone={vi.fn()}
        announce={vi.fn()}
        upload={vi.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Deselect and close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tab', { name: 'Notice bar' })).toBeTruthy();
  });
});
