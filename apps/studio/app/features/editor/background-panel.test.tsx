import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EditorProps } from './editor.tsx';
import { found, hideAll, lightSystem, mare, open, revealAll, site } from './render-editor.tsx';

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

    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Textos',
      'Itens',
      'Fundo',
      'Estilo',
      'Animação',
    ]);
    expect(screen.getByRole('tab', { name: 'Fundo' }).getAttribute('aria-selected')).toBe('true');
    expect(found(screen.getByText('Seção').parentElement).textContent).toContain('Benefícios');
  });

  it('offers every background type in the mockup order, the animated one last', async () => {
    await openBackground();

    const group = within(screen.getByRole('group', { name: 'Tipo de fundo' }));

    expect(group.getAllByRole('radio').map((input) => input.getAttribute('value'))).toEqual([
      'tema',
      'cor',
      'degrade',
      'imagem',
      'efeito',
      'mare',
    ]);
    expect(radio('Liso').checked).toBe(true);
    expect(radio('Animado').checked).toBe(false);
  });

  it('follows the editor language', async () => {
    await openBackground('en');

    expect(screen.getByRole('group', { name: 'Background type' })).toBeTruthy();
    for (const name of ['Plain', 'Color', 'Gradient', 'Effect', 'Animated'])
      expect(radio(name)).toBeTruthy();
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

describe('animated (Maré) background', () => {
  const OCEAN = ['#020B2B', '#0A3D91', '#1E7FD6', '#4CC7DD', '#D6FBFF'];
  const layer = () => section().querySelector<HTMLElement>('.mb-mare');
  const group = (name: string) => within(screen.getByRole('group', { name }));
  const run = () => {
    const last = mare.runs.at(-1);
    if (!last) throw new Error('no drawing started');
    return last;
  };
  const lastSent = () => run().updates.at(-1) ?? run().options;
  const live = () => document.querySelector('[aria-live="polite"]')?.textContent;
  const shade = () => found(layer()).style.getPropertyValue('--mb-mare-shade');

  async function openMare() {
    const user = await openBackground();
    await user.click(radio('Animado'));
    await act(() => Promise.resolve());
    return user;
  }

  afterEach(() => {
    mare.reset();
    Object.assign(window, { matchMedia: lightSystem });
  });

  it('starts the ocean look with the mockup defaults behind a hidden layer', async () => {
    await openMare();

    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /^Animado, selecionado/ }).checked,
    ).toBe(true);
    expect(found(layer()).getAttribute('aria-hidden')).toBe('true');
    expect(found(layer()).style.getPropertyValue('--mb-mare-bg')).toBe('#01061A');
    expect(mare.runs).toHaveLength(1);
    expect(run().host).toBe(layer());
    expect(run().options).toEqual({
      style: 'silk',
      colors: OCEAN,
      background: '#01061A',
      speed: 0.6,
      scale: 0.95,
      amplitude: 1,
      warp: 0.95,
      sheen: 0.7,
      tilt: 0.35,
      grain: 0.2,
      pointer: 'lens',
      ripples: 0.8,
      parallax: 0,
      seed: 2.1,
      autoplay: true,
    });
  });

  it('lists the 19 looks, the 10 motions, 4 speeds and 4 mouse reactions of the mockup', async () => {
    await openMare();

    expect(
      group('Escolha um')
        .getAllByRole('radio')
        .map((input) => input.closest('label')?.textContent),
    ).toEqual([
      'Seda',
      'Oceano',
      'Aurora',
      'Pôr do sol',
      'Pérola',
      'Pastel',
      'Neon',
      'Menta',
      'Lava',
      'Metal',
      'Meia-noite',
      'Orquídea',
      'Maré',
      'Anoitecer',
      'Âmbar',
      'Amanhecer',
      'Brisa',
      'Lagoa',
      'Brilho',
    ]);
    expect(group('Escolha um').getByRole('radio', { name: 'Oceano' })).toHaveProperty(
      'checked',
      true,
    );
    expect(
      group('Tipo de movimento')
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'Seda',
      'Manchas',
      'Aurora',
      'Líquido',
      'Linhas',
      'Bolhas',
      'Ondas',
      'Dunas',
      'Correnteza',
      'Fitas',
    ]);
    const values = (name: string) =>
      group(name)
        .getAllByRole<HTMLInputElement>('radio')
        .map((input) => input.value);
    expect(values('Velocidade')).toEqual(['0.25', '0.6', '1', '1.6']);
    expect(
      ['Bem lenta', 'Lenta', 'Normal', 'Rápida'].map(
        (name) => group('Velocidade').getByRole<HTMLInputElement>('radio', { name }).value,
      ),
    ).toEqual(['0.25', '0.6', '1', '1.6']);
    expect(group('Velocidade').getByRole('radio', { name: 'Lenta' })).toHaveProperty(
      'checked',
      true,
    );
    expect(values('Quando o mouse passa')).toEqual(['lens', 'swirl', 'ripple', 'none']);
    expect(
      ['Lupa', 'Redemoinho', 'Ondinhas', 'Nada'].map(
        (name) =>
          group('Quando o mouse passa').getByRole<HTMLInputElement>('radio', { name }).value,
      ),
    ).toEqual(['lens', 'swirl', 'ripple', 'none']);
  });

  it('applies a look from the table and keeps the mouse reaction, without restarting', async () => {
    const user = await openMare();

    await user.click(group('Escolha um').getByRole('radio', { name: 'Maré' }));

    expect(mare.runs).toHaveLength(1);
    expect(run().durations.at(-1)).toBe(900);
    expect(lastSent()).toMatchObject({
      style: 'waves',
      colors: ['#9FD3E0', '#4FA3C4', '#1F6F9F', '#0F4A7A', '#0A2E55'],
      background: '#CFE6EE',
      speed: 0.6,
      scale: 0.95,
      amplitude: 1,
      warp: 0.8,
      sheen: 0.6,
      tilt: 0.1,
      grain: 0.14,
      seed: 3.4,
      pointer: 'lens',
    });
    expect(found(layer()).style.getPropertyValue('--mb-mare-bg')).toBe('#CFE6EE');
  });

  it('changes the motion, the speed and the mouse reaction', async () => {
    const user = await openMare();

    await user.click(group('Tipo de movimento').getByRole('button', { name: 'Ondas' }));
    await user.click(group('Velocidade').getByRole('radio', { name: 'Rápida' }));
    await user.click(group('Quando o mouse passa').getByRole('radio', { name: 'Ondinhas' }));

    expect(lastSent()).toMatchObject({ style: 'waves', speed: 1.6, pointer: 'ripple' });
    expect(
      group('Tipo de movimento')
        .getByRole('button', { name: 'Ondas' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('hides the fine tuning until asked and shows each slider as a percentage', async () => {
    const user = await openMare();
    const more = screen.getByRole('button', { name: 'Mais opções' });

    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('slider')).toBeNull();
    await user.click(more);

    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen
        .getAllByRole('slider')
        .map((slider) => [
          slider.id && document.querySelector(`label[for="${slider.id}"]`)?.textContent,
          slider.getAttribute('min'),
          slider.getAttribute('max'),
          slider.getAttribute('step'),
          slider.getAttribute('aria-valuetext'),
        ]),
    ).toEqual([
      ['Tamanho do desenho', '0.4', '2', '0.05', '48%'],
      ['Intensidade', '0', '2', '0.05', '50%'],
      ['Distorção', '0', '2', '0.05', '48%'],
      ['Brilho', '0', '1.2', '0.05', '58%'],
      ['Textura granulada', '0', '0.6', '0.01', '33%'],
      ['Profundidade 3D', '0', '0.75', '0.01', '47%'],
    ]);
  });

  it('sends slider, splash, scroll and new drawing changes, with one undo step per drag', async () => {
    const user = await openMare();
    await user.click(screen.getByRole('button', { name: 'Mais opções' }));
    const size = screen.getByRole('slider', { name: 'Tamanho do desenho' });

    fireEvent.change(size, { target: { value: '1.5' } });
    fireEvent.change(size, { target: { value: '1.8' } });
    fireEvent.pointerUp(size);
    await user.click(screen.getByRole('switch', { name: 'Respingo ao clicar' }));
    await user.click(screen.getByRole('switch', { name: 'Acompanhar a rolagem' }));

    expect(lastSent()).toMatchObject({ scale: 1.8, ripples: 0, parallax: 0.4 });
    await user.click(screen.getByRole('button', { name: 'Mudar o desenho' }));
    const { seed } = lastSent();
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(10);
    await user.click(undo());
    await user.click(undo());
    await user.click(undo());
    expect(lastSent()).toMatchObject({ scale: 1.8, ripples: 0.8, parallax: 0 });
    await user.click(undo());
    expect(lastSent()).toMatchObject({ scale: 0.95 });
  });

  it('never draws the current drawing again', async () => {
    const user = await openMare();
    await user.click(screen.getByRole('button', { name: 'Mais opções' }));
    vi.spyOn(crypto, 'getRandomValues').mockImplementationOnce((array) => {
      (array as Uint16Array)[0] = 210;
      return array;
    });

    await user.click(screen.getByRole('button', { name: 'Mudar o desenho' }));

    expect(lastSent()).toMatchObject({ seed: 2.11 });
    await user.click(undo());
    expect(lastSent()).toMatchObject({ seed: 2.1 });
  });

  it('builds the colors from the brand accent and announces it', async () => {
    const user = await openMare();

    await user.click(screen.getByRole('button', { name: 'Usar as cores da minha marca' }));
    await act(() => Promise.resolve());

    expect(lastSent()).toMatchObject({
      colors: [site.theme.accent.toUpperCase(), '#112233', '#445566', '#778899', '#AABBCC'],
    });
    expect(group('Escolha um').queryByRole('radio', { checked: true })).toBeNull();
    expect(live()).toBe('Fundo com as cores da sua marca');
    expect(document.querySelector('.animate-pop')?.textContent).toBe(
      'Fundo com as cores da sua marca',
    );
  });

  it('says so when the brand colors cannot be loaded and keeps the look', async () => {
    const user = await openMare();
    mare.failing = true;

    await user.click(screen.getByRole('button', { name: 'Usar as cores da minha marca' }));
    await act(() => Promise.resolve());

    expect(lastSent()).toMatchObject({ colors: OCEAN });
    expect(live()).toBe('Não deu para usar as cores agora. Tente de novo.');
  });

  it('darkens more than picked when the text would not be readable and says so', async () => {
    const user = await openMare();

    await user.click(group('Escurecer para o texto aparecer').getByRole('radio', { name: 'Nada' }));

    expect(shade()).toBe('rgba(0,0,0,0.65)');
    expect(screen.getByText('Escurecemos um pouco mais para o texto ficar legível.')).toBeTruthy();
    await user.click(group('Escolha um').getByRole('radio', { name: 'Pérola' }));
    expect(shade()).toBe('rgba(0,0,0,0)');
    expect(screen.queryByText('Escurecemos um pouco mais para o texto ficar legível.')).toBeNull();
  });

  it('shows a still frame when the visitor asks for less motion', async () => {
    Object.assign(window, {
      matchMedia: (media: string) => ({
        matches: media.includes('reduce'),
        media,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });

    const user = await openMare();

    expect(run().options).toMatchObject({ autoplay: false });
    expect(run().playing).toBe(false);
    await user.click(group('Escolha um').getByRole('radio', { name: 'Maré' }));
    expect(lastSent()).toMatchObject({ style: 'waves' });
    expect(run().durations.at(-1)).toBe(0);
  });

  it('says nothing about brand colors when the background changed while they loaded', async () => {
    const user = await openMare();
    mare.holding = true;

    await user.click(screen.getByRole('button', { name: 'Usar as cores da minha marca' }));
    await user.click(radio('Cor'));
    await act(() => {
      mare.release();
      return Promise.resolve();
    });

    expect(painted()).toBe(ACCENT);
    expect(live()).not.toBe('Fundo com as cores da sua marca');
    expect(document.querySelector('.animate-pop')).toBeNull();
  });

  it('turns the animated tile off, with the reason, once three sections use it', async () => {
    const user = open();
    const pick = async (row: number) => {
      await user.click(within(found(rows()[row])).getAllByRole('button')[0] ?? document.body);
      await user.click(screen.getByRole('tab', { name: 'Fundo' }));
    };
    for (const row of [0, 1, 2]) {
      await pick(row);
      await user.click(radio('Animado'));
    }
    await pick(3);

    const tile = screen.getByRole<HTMLInputElement>('radio', { name: /^Animado/ });
    expect(tile.disabled).toBe(true);
    expect(found(tile.closest('label')).textContent).toContain(
      'Cada site pode ter até 3 seções com fundo animado.',
    );
    expect(screen.getByText('Cada site pode ter até 3 seções com fundo animado.').tagName).toBe(
      'P',
    );
    await pick(0);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Animado/ }).disabled).toBe(false);
  });

  it('keeps the plain color when the drawing cannot run', async () => {
    mare.supported = false;

    await openMare();

    expect(run().destroyed).toBe(true);
    expect(found(layer()).style.getPropertyValue('--mb-mare-bg')).toBe('#01061A');
  });

  it('keeps the plain color when the drawing fails to start', async () => {
    mare.breaking = true;

    await openMare();

    expect(mare.runs).toHaveLength(0);
    expect(found(layer()).style.getPropertyValue('--mb-mare-bg')).toBe('#01061A');
  });

  it('pauses the drawing while its section is off screen and plays it again on the way back', async () => {
    await openMare();

    act(hideAll);
    expect(run().playing).toBe(false);

    act(revealAll);
    expect(run().playing).toBe(true);
  });

  it('does not touch the drawing while the section text is typed', async () => {
    const user = await openMare();
    const sent = run().updates.length;

    await user.click(screen.getByRole('tab', { name: 'Textos' }));
    await user.type(found(screen.getAllByLabelText('Título')[0]), '!');

    expect(run().updates).toHaveLength(sent);
    expect(mare.runs).toHaveLength(1);
  });

  it('stops the drawing when another background is picked', async () => {
    const user = await openMare();

    await user.click(radio('Cor'));

    expect(run().destroyed).toBe(true);
    expect(layer()).toBeNull();
  });
});
