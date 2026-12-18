import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Publish, Unpublish } from './publish.ts';
import { found, open, site } from './render-editor.tsx';

afterEach(cleanup);

const button = () => screen.getByRole('button', { name: 'Publicar' });
const first = (name: string) => {
  const aside = within(found(document.querySelector('aside')));
  return found(aside.getAllByRole('button', { name })[0]);
};

describe('unpublish button', () => {
  const ask = () => screen.getByRole('button', { name: 'Despublicar' });

  it('is hidden until the site has been published', () => {
    open({ publication: 'never' });

    expect(screen.queryByRole('button', { name: 'Despublicar' })).toBeNull();
  });

  it('asks first, can be cancelled with the keyboard and sends nothing', async () => {
    const unpublish = vi.fn<Unpublish>();
    const user = open({ publication: 'published', unpublish });

    await user.click(ask());
    expect(screen.getByText(/Tirar o site do ar/)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
    await user.keyboard('{Escape}');

    expect(unpublish).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(ask());
    expect(screen.getByText('Publicado')).toBeTruthy();
  });

  it('goes offline after the confirmation and announces it', async () => {
    const unpublish = vi.fn<Unpublish>(() => Promise.resolve({ type: 'unpublished' }));
    const user = open({ publication: 'published', unpublish });

    await user.click(ask());
    await user.click(screen.getByRole('button', { name: 'Sim, despublicar' }));

    expect(unpublish).toHaveBeenCalledTimes(1);
    const announcement = screen
      .getAllByRole('status')
      .find((region) => region.textContent.includes('Site fora do ar'));
    expect(announcement).toBeDefined();
    expect(screen.getByText('Ainda não publicado')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'loja.plovatto.dev' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Despublicar' })).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it('shows why the server refused and keeps the site published', async () => {
    const user = open({
      publication: 'published',
      unpublish: () => Promise.resolve({ type: 'refused', error: 'error.unexpected' }),
    });

    await user.click(ask());
    await user.click(screen.getByRole('button', { name: 'Sim, despublicar' }));

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Publicado')).toBeTruthy();
  });

  it.each([
    ['unpublish.too_soon', undefined, 'Aguarde alguns segundos antes de despublicar de novo.'],
    ['unpublish.daily_limit', { max: 30 }, 'Você já despublicou 30 vezes hoje.'],
  ] as const)('explains %s in the site language', async (error, params, text) => {
    const user = open({
      publication: 'published',
      unpublish: () => Promise.resolve({ type: 'refused', error, ...(params && { params }) }),
    });

    await user.click(ask());
    await user.click(screen.getByRole('button', { name: 'Sim, despublicar' }));

    expect(screen.getByRole('alert').textContent).toContain(text);
  });

  it('tells a signed-out visitor to sign in again', async () => {
    const user = open({
      publication: 'published',
      unpublish: () => Promise.resolve({ type: 'signedOut' }),
    });

    await user.click(ask());
    await user.click(screen.getByRole('button', { name: 'Sim, despublicar' }));

    expect(screen.getByRole('alert').textContent).toContain('Sua sessão expirou');
  });
});

describe('publish button', () => {
  it('saves the pending edit before publishing and follows the three states', async () => {
    const order: string[] = [];
    const publish = vi.fn<Publish>((rev) => {
      order.push(`publish ${String(rev)}`);
      return Promise.resolve({ type: 'published' });
    });
    const user = open({
      publish,
      send: (_site, rev) => {
        order.push('save');
        return Promise.resolve({ type: 'saved', rev: rev + 1 });
      },
    });
    expect(screen.getByText('Ainda não publicado')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'loja.plovatto.dev' })).toBeNull();

    await user.click(first('Ocultar'));
    await user.click(button());

    expect(order).toEqual(['save', 'publish 2']);
    expect(screen.getByText('Publicado')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'loja.plovatto.dev' }).getAttribute('href')).toBe(
      'https://loja.plovatto.dev',
    );

    await user.click(first('Remover'));
    expect(screen.getByText('Há mudanças não publicadas')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByText('Publicado')).toBeTruthy();
  });

  it('does not publish when the save finds another tab', async () => {
    const publish = vi.fn<Publish>();
    const user = open({ publish, send: () => Promise.resolve({ type: 'conflict' }) });

    await user.click(first('Ocultar'));
    await user.click(button());

    expect(publish).not.toHaveBeenCalled();
  });

  it('shows why the server refused', async () => {
    const user = open({
      publication: 'changed',
      publish: () => Promise.resolve({ type: 'refused', error: 'publish.too_soon' }),
    });

    await user.click(button());

    expect(screen.getByRole('alert').textContent).toContain('Aguarde alguns segundos');
    expect(screen.getByText('Há mudanças não publicadas')).toBeTruthy();
  });

  it('is disabled with a visible reason when every section is hidden', () => {
    open({
      site: { ...site, sections: site.sections.map((section) => ({ ...section, hidden: true })) },
    });

    expect(button()).toHaveProperty('disabled', true);
    expect(screen.getByText('Deixe pelo menos uma seção visível para publicar.')).toBeTruthy();
  });
});
