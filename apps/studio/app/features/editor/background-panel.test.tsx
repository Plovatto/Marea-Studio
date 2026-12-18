import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EditorProps } from './editor.tsx';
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

async function openBackground(
  locale: 'pt-BR' | 'en' = 'pt-BR',
  upload: EditorProps['upload'] = vi.fn(),
) {
  const user = open({ locale, upload });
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

  it('offers the image background and leaves out the animated one', async () => {
    await openBackground();

    const group = within(screen.getByRole('group', { name: 'Tipo de fundo' }));

    expect(group.getAllByRole('radio').map((input) => input.getAttribute('value'))).toEqual([
      'tema',
      'cor',
      'degrade',
      'imagem',
      'efeito',
    ]);
    expect(radio('Liso').checked).toBe(true);
    expect(screen.queryByRole('radio', { name: /Animado/ })).toBeNull();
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

describe('image background', () => {
  const key = 'sites/site-1/img/photo1234567.jpg';
  const photo = () => section().querySelector<HTMLElement>('.mb-photo');
  const file = new File(['photo'], 'foto.jpg', { type: 'image/jpeg' });
  const imageTile = () => screen.getByRole<HTMLInputElement>('radio', { name: /^Imagem\b/ });
  const uploaded = () => vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key }));

  it('asks for a file first and leaves the section as it was', async () => {
    const user = await openBackground();
    const before = painted();

    await user.click(imageTile());

    expect(imageTile().checked).toBe(true);
    expect(screen.getByLabelText('Enviar imagem do computador')).toBeTruthy();
    expect(screen.getByText('JPG, PNG ou WebP. A imagem é reduzida antes de enviar.')).toBeTruthy();
    expect(painted()).toBe(before);
    expect(photo()).toBeNull();
    await user.click(imageTile());
    expect(screen.queryByLabelText('Enviar imagem do computador')).toBeNull();
    expect(radio('Liso').checked).toBe(true);
  });

  it('draws the uploaded image under a medium overlay and announces it', async () => {
    const upload = uploaded();
    const user = await openBackground('pt-BR', upload);
    await user.click(imageTile());

    await user.upload(screen.getByLabelText('Enviar imagem do computador'), file);

    expect(upload).toHaveBeenCalledWith(file, 'background');
    const layer = found(photo());
    expect(layer.dataset.effect).toBe('parada');
    expect(layer.style.backgroundImage).toContain('/editar/site-1/imagens/photo1234567.jpg');
    expect(layer.style.backgroundImage).toContain('rgba(0, 0, 0, 0.45)');
    expect(radio('Parada').checked).toBe(true);
    expect(radio('Médio').checked).toBe(true);
    expect(screen.getByLabelText('Trocar imagem')).toBeTruthy();
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('Imagem aplicada');
  });

  it('changes the effect and the overlay and undoes each pick', async () => {
    const user = await openBackground('pt-BR', uploaded());
    await user.click(imageTile());
    await user.upload(screen.getByLabelText('Enviar imagem do computador'), file);

    await user.click(radio('Zoom lento'));
    await user.click(radio('Bastante'));

    expect(found(photo()).dataset.effect).toBe('zoom');
    expect(found(photo()).style.backgroundImage).toContain('rgba(0, 0, 0, 0.65)');
    await user.click(undo());
    expect(found(photo()).style.backgroundImage).toContain('rgba(0, 0, 0, 0.45)');
    await user.click(undo());
    await user.click(undo());
    expect(photo()).toBeNull();
  });

  it('keeps a pick made while a new image is uploading', async () => {
    const second = 'sites/site-1/img/second12345.webp';
    const gate: { open?: (result: { type: 'uploaded'; key: string }) => void } = {};
    const pending = new Promise<{ type: 'uploaded'; key: string }>((resolve) => {
      gate.open = resolve;
    });
    const upload = vi
      .fn<EditorProps['upload']>()
      .mockResolvedValueOnce({ type: 'uploaded', key })
      .mockReturnValueOnce(pending);
    const user = await openBackground('pt-BR', upload);
    await user.click(imageTile());
    await user.upload(screen.getByLabelText('Enviar imagem do computador'), file);

    await user.upload(screen.getByLabelText('Trocar imagem'), file);
    await user.click(radio('Fica fixa ao rolar'));
    await act(async () => {
      gate.open?.({ type: 'uploaded', key: second });
      await Promise.resolve();
    });

    expect(found(photo()).dataset.effect).toBe('paralaxe');
    expect(found(photo()).style.backgroundImage).toContain('second12345.webp');
  });

  it('keeps the background and shows the reason when the upload is refused', async () => {
    const upload = vi.fn(() =>
      Promise.resolve({
        type: 'refused' as const,
        error: 'image.limit_reached' as const,
        params: { max: 40 },
      }),
    );
    const user = await openBackground('en', upload);
    await user.click(screen.getByRole('radio', { name: /^Image\b/ }));

    await user.upload(screen.getByLabelText('Upload an image from your computer'), file);

    expect(screen.getByRole('alert').textContent).toBe(
      'This site reached its limit of 40 images. Images used neither on the page nor on the published site are deleted after a day.',
    );
    expect(photo()).toBeNull();
  });
});
