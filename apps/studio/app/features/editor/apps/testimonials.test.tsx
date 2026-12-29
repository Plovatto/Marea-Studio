import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import type { UploadImage } from '../shared/index.ts';
import { addSection } from '../shared/index.ts';
import { found, open, site } from '../render-editor.tsx';

const withTestimonials = addSection(
  site,
  createSection('testimonials', 'testimsec1', 'pt-BR'),
  null,
);

const canvas = () => within(screen.getByTestId('canvas'));
const panel = () => within(found(document.querySelectorAll('aside')[1]));
const items = () => panel().getAllByRole('listitem');
const item = (index: number) => within(found(items()[index]));
const section = () => found(document.querySelector<HTMLElement>('[data-type="testimonials"]'));
const quotes = () =>
  Array.from(section().querySelectorAll('blockquote'), (quote) => quote.textContent);

async function select(upload?: UploadImage) {
  const user = open(upload ? { site: withTestimonials, upload } : { site: withTestimonials });
  const sections = within(found(document.querySelector('aside')));
  await user.click(sections.getByRole('button', { name: 'Depoimentos' }));
  await user.click(screen.getByRole('tab', { name: 'Itens' }));
  return user;
}

afterEach(cleanup);

describe('testimonials section in the editor', () => {
  it('starts with three placeholder testimonials in the editor language', async () => {
    await select();
    expect(canvas().getByRole('heading', { name: 'O que nossos clientes dizem' })).toBeTruthy();
    expect(quotes()).toHaveLength(3);
    expect(items()).toHaveLength(3);
    expect(item(0).getByLabelText('Texto')).toBeTruthy();
    expect(item(0).getByLabelText('Assinatura')).toBeTruthy();
    expect(item(0).getByLabelText('Cargo ou cidade')).toBeTruthy();
  });

  it('shows the typed text, author and role on the page', async () => {
    const user = await select();
    const author = item(0).getByLabelText('Assinatura');
    await user.clear(author);
    await user.type(author, 'Ana Souza');
    const role = item(0).getByLabelText('Cargo ou cidade');
    await user.clear(role);
    await user.type(role, 'Padaria · Recife');
    await user.tab();
    expect(section().querySelector('.mb-testimonial-author')?.textContent).toBe('Ana Souza');
    expect(section().querySelector('.mb-testimonial-role')?.textContent).toBe('Padaria · Recife');
  });

  it('refuses an empty author and says why', async () => {
    const user = await select();
    await user.clear(item(0).getByLabelText('Assinatura'));
    expect(item(0).getByText('Preencha este campo.')).toBeTruthy();
  });

  it('adds, removes and moves testimonials', async () => {
    const user = await select();
    await user.click(panel().getByRole('button', { name: 'Adicionar item' }));
    expect(quotes()).toHaveLength(4);
    await user.click(item(3).getByRole('button', { name: 'Remover item' }));
    expect(quotes()).toHaveLength(3);
    const first = quotes()[0];
    await user.click(item(0).getByRole('button', { name: 'Mover para baixo' }));
    expect(quotes()[1]).toBe(first);
  });

  it('adds a decorative photo next to the author name, and removes it', async () => {
    const upload = vi.fn(() =>
      Promise.resolve({ type: 'uploaded' as const, key: 'sites/site-1/img/photoana001.webp' }),
    );
    const user = await select(upload);
    const file = new File(['photo'], 'ana.webp', { type: 'image/webp' });
    await user.upload(found(item(0).getByLabelText('Enviar imagem do computador')), file);
    expect(upload).toHaveBeenCalledWith(file, 'avatar');
    const photos = () => section().querySelectorAll('img');
    expect(photos()).toHaveLength(1);
    expect(found(photos()[0]).getAttribute('src')).toBe('/editar/site-1/imagens/photoana001.webp');
    expect(found(photos()[0]).getAttribute('alt')).toBe('');
    expect(item(0).getByRole('button', { name: 'Tirar imagem' })).toBeTruthy();
    expect(item(1).queryByRole('button', { name: 'Tirar imagem' })).toBeNull();
    await user.click(item(0).getByRole('button', { name: 'Tirar imagem' }));
    expect(photos()).toHaveLength(0);
  });

  it('keeps the page unchanged when the upload is refused', async () => {
    const upload = vi.fn(() =>
      Promise.resolve({ type: 'refused' as const, error: 'image.too_large' as const }),
    );
    const user = await select(upload);
    const file = new File(['photo'], 'ana.webp', { type: 'image/webp' });
    await user.upload(found(item(0).getByLabelText('Enviar imagem do computador')), file);
    expect(section().querySelectorAll('img')).toHaveLength(0);
  });
});
