import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Publish } from './publish.ts';
import { found, open, site } from './render-editor.tsx';

afterEach(cleanup);

const button = () => screen.getByRole('button', { name: 'Publicar' });
const first = (name: string) => {
  const aside = within(found(document.querySelector('aside')));
  return found(aside.getAllByRole('button', { name })[0]);
};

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
