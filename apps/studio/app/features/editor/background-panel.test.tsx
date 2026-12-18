import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open, site } from './render-editor.tsx';

const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)).join(', ')})`;

const ACCENT = rgb(site.theme.accent);
const PAGE = rgb(site.theme.pageBg);

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const section = () =>
  found(
    document.querySelector<HTMLElement>('[data-testid="canvas"] section[data-type="benefits"]'),
  );
const painted = () => section().style.background;
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const picked = () =>
  screen.getByRole<HTMLInputElement>('radio', { name: /^Cor, selecionado, ative de novo/ });
const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

async function openBackground(locale: 'pt-BR' | 'en' = 'pt-BR') {
  const user = open({ locale });
  await user.click(within(found(rows()[1])).getByRole('button', { name: 'Benefícios' }));
  await user.click(screen.getByRole('tab', { name: locale === 'en' ? 'Background' : 'Fundo' }));
  return user;
}

afterEach(cleanup);

describe('background tab', () => {
  it('sits beside the texts and items tabs with an accessible name', async () => {
    await openBackground();

    const tabs = within(screen.getByRole('tablist', { name: 'Ajustes da seção' })).getAllByRole(
      'tab',
    );

    expect(tabs.map((tab) => tab.textContent)).toEqual(['Textos', 'Itens', 'Fundo', 'Animação']);
    expect(screen.getByRole('tab', { name: 'Fundo' }).getAttribute('aria-selected')).toBe('true');
    expect(found(screen.getByText('Seção').parentElement).textContent).toContain('Benefícios');
  });

  it('offers only the backgrounds that need no upload and no script', async () => {
    await openBackground();

    const group = within(screen.getByRole('group', { name: 'Tipo de fundo' }));

    expect(group.getAllByRole('radio').map((input) => input.getAttribute('value'))).toEqual([
      'tema',
      'cor',
      'degrade',
      'efeito',
    ]);
    expect(radio('Liso').checked).toBe(true);
    expect(screen.queryByRole('radio', { name: /Imagem|Animado/ })).toBeNull();
  });

  it('follows the editor language', async () => {
    await openBackground('en');

    expect(screen.getByRole('group', { name: 'Background type' })).toBeTruthy();
    for (const name of ['Plain', 'Color', 'Gradient', 'Effect']) expect(radio(name)).toBeTruthy();
  });

  it('closes the panel with the close button', async () => {
    const user = await openBackground();

    await user.click(screen.getByRole('button', { name: 'Desmarcar e fechar' }));

    expect(screen.queryByRole('tablist', { name: 'Ajustes da seção' })).toBeNull();
  });
});

describe('plain colour', () => {
  it('paints the section with the brand colour and offers swatches', async () => {
    const user = await openBackground();

    await user.click(radio('Cor'));

    expect(painted()).toBe(ACCENT);
    expect(picked().checked).toBe(true);
    const swatches = within(screen.getByRole('group', { name: 'Cor' }));
    expect(swatches.getByRole('button', { name: '#0B0B10' })).toBeTruthy();
    await user.click(swatches.getByRole('button', { name: '#FDE2E4' }));
    expect(painted()).toBe(rgb('#FDE2E4'));
  });

  it('turns back to the plain background when the picked tile is clicked again', async () => {
    const user = await openBackground();

    await user.click(radio('Cor'));
    await user.click(picked());

    expect(radio('Liso').checked).toBe(true);
    expect(painted()).toBe(PAGE);
    expect(screen.queryByRole('group', { name: 'Cor' })).toBeNull();
  });

  it('keeps the cross visible but out of the name and explains the second click', async () => {
    const user = await openBackground();

    await user.click(radio('Cor'));

    const label = found(picked().closest('label'));
    expect(label.textContent).toContain('×');
    const hidden = Array.from(label.querySelectorAll('[aria-hidden="true"]'));
    expect(hidden.some((node) => node.textContent.includes('×'))).toBe(true);
    expect(picked().getAttribute('aria-label')).toBeNull();
    expect(label.textContent).toContain('para: Liso');
    expect(radio('Liso').closest('label')?.textContent).not.toContain('×');
  });

  it('announces the switch back to the plain background', async () => {
    const user = await openBackground();

    await user.click(radio('Efeito'));
    await user.click(screen.getByRole('radio', { name: /^Efeito, selecionado/ }));

    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'Fundo de volta para: Liso.',
    );
  });

  it('keeps one undo step per pick', async () => {
    const user = await openBackground();

    await user.click(radio('Cor'));
    await user.click(screen.getByRole('button', { name: '#0B0B10' }));
    await user.click(screen.getByRole('button', { name: '#FDE2E4' }));
    await user.click(undo());
    expect(painted()).toBe(rgb('#0B0B10'));
    await user.click(undo());
    expect(painted()).toBe(ACCENT);
    await user.click(undo());
    expect(painted()).toBe(PAGE);
  });

  it('merges a drag on the colour picker into one undo step', async () => {
    const user = await openBackground();

    await user.click(radio('Cor'));
    const picker = screen.getByLabelText('Outra cor');
    for (const value of ['#111111', '#222222', '#333333']) {
      fireEvent.input(picker, { target: { value } });
    }
    expect(painted()).toBe(rgb('#333333'));
    fireEvent.change(picker);
    await user.click(undo());
    expect(painted()).toBe(ACCENT);
  });
});

describe('gradient', () => {
  it('starts from the brand colours and picks the direction from names', async () => {
    const user = await openBackground();

    await user.click(radio('Degradê'));

    expect(painted()).toContain(`linear-gradient(135deg, ${ACCENT}`);
    expect(radio('Diagonal').checked).toBe(true);
    await user.click(radio('De cima para baixo'));
    expect(painted()).toContain('linear-gradient(180deg');
    await user.click(radio('Lado a lado'));
    expect(painted()).toContain('linear-gradient(90deg');
    await user.click(radio('Do centro'));
    expect(painted()).toContain('radial-gradient(circle at 30% 20%');
  });

  it('names both colour inputs', async () => {
    await openBackground();

    fireEvent.click(radio('Degradê'));

    expect(screen.getByLabelText<HTMLInputElement>('Cor inicial').value).toBe('#0e6e78');
    expect(screen.getByLabelText<HTMLInputElement>('Cor final').value).toBe('#ff7a3d');
  });

  it('keeps a colour drag and a direction pick as separate undo steps', async () => {
    const user = await openBackground();

    await user.click(radio('Degradê'));
    const from = screen.getByLabelText('Cor inicial');
    fireEvent.input(from, { target: { value: '#111111' } });
    fireEvent.input(from, { target: { value: '#222222' } });
    fireEvent.change(from);
    await user.click(radio('Lado a lado'));
    expect(painted()).toContain(`linear-gradient(90deg, ${rgb('#222222')}`);
    await user.click(undo());
    expect(painted()).toContain(`linear-gradient(135deg, ${rgb('#222222')}`);
    await user.click(undo());
    expect(painted()).toContain(`linear-gradient(135deg, ${ACCENT}`);
  });
});

describe('effect', () => {
  it('draws the picked pattern over the page colour', async () => {
    const user = await openBackground();

    await user.click(radio('Efeito'));

    expect(radio('Pontos').checked).toBe(true);
    expect(painted()).toContain('22px 22px');
    expect(painted().endsWith(PAGE)).toBe(true);
    await user.click(radio('Grade'));
    expect(painted()).toContain('32px 32px');
    await user.click(radio('Listras'));
    expect(painted()).toContain('repeating-linear-gradient(135deg');
    await user.click(radio('Granulado'));
    expect(painted()).toContain('4px 4px');
    await user.click(radio('Luz'));
    expect(painted()).toContain('radial-gradient(at 50% 0%');
  });

  it('undoes a pattern pick in one step', async () => {
    const user = await openBackground();

    await user.click(radio('Efeito'));
    await user.click(radio('Grade'));
    await user.click(undo());

    expect(radio('Pontos').checked).toBe(true);
  });

  it('shows previews with the site colours in every tile', async () => {
    const user = await openBackground();

    await user.click(radio('Efeito'));

    const tiles = within(screen.getByRole('group', { name: 'Desenho' })).getAllByRole('radio');
    expect(tiles).toHaveLength(5);
    for (const tile of tiles) {
      const preview = found(tile.parentElement?.querySelector<HTMLElement>('span[aria-hidden]'));
      expect(preview.innerHTML).toContain('style=');
    }
  });
});
