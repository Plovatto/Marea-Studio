import { siteSchema, type Site } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Assist } from './assist.ts';
import { found, open, site } from './render-editor.tsx';

const WAIT = { timeout: 4000 };

const styles = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `ownstyle${String(index).padStart(2, '0')}`,
    name: `Estilo ${String(index + 1)}`,
    fill: '#112233',
  }));

const withButtons = (count: number, theme: Partial<Site['theme']> = {}) =>
  siteSchema.parse({
    ...site,
    theme: { ...site.theme, ...theme },
    customStyles: { buttons: styles(count), cards: [] },
  });

const created = (kind: 'buttons' | 'cards') => ({
  type: 'ok' as const,
  status: 200,
  body: {
    calls: [{ name: 'create_custom_style', args: { kind, style: { name: 'Neon rosa' } } }],
    reply: null,
    limited: false,
    usage: { used: 19, quota: 30 },
  },
});

async function openGroup(name: string, props: Parameters<typeof open>[0] = {}) {
  const user = open(props);
  await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  await user.click(screen.getByRole('button', { name }));
  return user;
}

const header = (name: string) => screen.getByRole('button', { name });

const summary = (name: string) =>
  document.getElementById(header(name).getAttribute('aria-describedby') ?? '')?.textContent;

const radio = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });

const tile = () => screen.getByRole('button', { name: 'Criar com IA' });

const page = () => found(screen.getByTestId('canvas').querySelector('.mb-site'));

const remove = (name: string) =>
  screen.getByRole('button', { name: `Apagar do catálogo: ${name}` });

async function request(user: ReturnType<typeof open>, label: string) {
  await user.click(tile());
  await user.type(screen.getByLabelText(label), 'Neon rosa que pulsa');
  await user.click(screen.getByRole('button', { name: 'Criar' }));
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('own styles in the appearance catalog', () => {
  it('lists own items with the tag, the count and a preview built like the page', async () => {
    await openGroup('Botões', { site: withButtons(2) });

    expect(radio(/^Estilo 1, ?Só seu/).checked).toBe(false);
    expect(screen.getByText('Estilos só seus: 2 de 8')).toBeTruthy();
    const preview = radio(/^Estilo 1, ?Só seu/)
      .closest('label')
      ?.querySelector('.mb-site');
    expect(preview?.getAttribute('data-custom-button')).toBe('parado');
    expect(preview?.getAttribute('style')).toContain('--mb-cb-bg: #112233');
  });

  it('picks an own item, names it in the summary and leaves it for a built-in one', async () => {
    const user = await openGroup('Botões', { site: withButtons(2) });
    const builtIn = summary('Botões');

    await user.click(radio(/^Estilo 2, ?Só seu/));

    expect(radio(/^Estilo 2, ?Só seu/).checked).toBe(true);
    expect(page().getAttribute('data-custom-button')).toBe('parado');
    expect(summary('Botões')).toBe('Estilo 2');

    await user.click(radio(new RegExp(`^${builtIn ?? ''}$`)));

    expect(radio(/^Estilo 2, ?Só seu/).checked).toBe(false);
    expect(page().hasAttribute('data-custom-button')).toBe(false);
    expect(summary('Botões')).toBe(builtIn);
  });

  it('deletes the picked item, clears the pick and brings both back on undo', async () => {
    const user = await openGroup('Botões', {
      site: withButtons(2, { customButton: 'ownstyle00' }),
    });

    await user.click(remove('Estilo 1'));

    expect(screen.queryByRole('radio', { name: /^Estilo 1,/ })).toBeNull();
    expect(page().hasAttribute('data-custom-button')).toBe(false);
    expect(screen.getAllByText('Apagado do seu catálogo.').length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(tile());

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(radio(/^Estilo 1, ?Só seu/).checked).toBe(true);
    expect(page().getAttribute('data-custom-button')).toBe('parado');
  });

  it('keeps the pick when another item is deleted', async () => {
    const user = await openGroup('Botões', {
      site: withButtons(2, { customButton: 'ownstyle01' }),
    });

    await user.click(remove('Estilo 1'));

    expect(radio(/^Estilo 2, ?Só seu/).checked).toBe(true);
    expect(screen.getByText('Estilos só seus: 1 de 8')).toBeTruthy();
  });

  it('closes the creation tile at 8 items until one is deleted', async () => {
    const user = await openGroup('Botões', { site: withButtons(8) });

    await user.click(tile());

    expect(tile().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(/Catálogo cheio/)).toBeTruthy();
    expect(screen.queryByLabelText('Descreva o botão dos seus sonhos')).toBeNull();

    await user.click(remove('Estilo 8'));

    expect(tile().getAttribute('aria-disabled')).toBe('false');
  });

  it('asks the assistant for one kind, picks the new style and says it was saved', async () => {
    const assist = vi.fn<Assist>(() => Promise.resolve(created('cards')));
    const user = await openGroup('Cartões', { assist });

    await request(user, 'Como devem ser os cartões?');

    await screen.findAllByText(/Ficou salvo no seu catálogo/, undefined, WAIT);
    expect(assist).toHaveBeenCalledWith(
      expect.objectContaining({ style: 'cards', message: 'Neon rosa que pulsa', rev: 1 }),
    );
    expect(radio(/^Neon rosa, ?Só seu/).checked).toBe(true);
    expect(summary('Cartões')).toBe('Neon rosa');
    expect(screen.queryByLabelText('Como devem ser os cartões?')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(screen.queryByRole('radio', { name: /^Neon rosa,/ })).toBeNull();
  });

  it('keeps the box and shows the error when the request is refused', async () => {
    const assist: Assist = () => Promise.resolve({ type: 'refused', error: 'ai.catalog_full' });
    const user = await openGroup('Botões', { assist });

    await request(user, 'Descreva o botão dos seus sonhos');

    await screen.findAllByText(/Este catálogo está cheio/, undefined, WAIT);
    expect(screen.getByLabelText('Descreva o botão dos seus sonhos')).toHaveProperty(
      'value',
      'Neon rosa que pulsa',
    );
  });

  it('cancels its own request and applies nothing', async () => {
    const assist: Assist = () => new Promise(() => undefined);
    const user = await openGroup('Botões', { assist });

    await request(user, 'Descreva o botão dos seus sonhos');
    const form = found(screen.getByLabelText('Descreva o botão dos seus sonhos').closest('form'));
    await user.click(within(form).getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByLabelText('Descreva o botão dos seus sonhos')).toBeNull();
    expect(screen.getByText('Estilos só seus: 0 de 8')).toBeTruthy();
    expect(screen.getAllByText(/Cancelado/).length).toBeGreaterThan(0);
  });
});
