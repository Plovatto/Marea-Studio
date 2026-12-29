import { LIMITS, type Site } from '@marea/schema';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import type { UploadImage } from '../shared/index.ts';
import { SeoPanel } from './seo-panel.tsx';

const KEY = 'sites/site-1/img/abcdefghij.jpg';

const refuse: UploadImage = () => Promise.resolve({ type: 'refused', error: 'image.invalid' });

interface HarnessProps {
  seen: { site: Site };
  upload?: UploadImage;
  announce?: (message: string) => void;
  initial?: Site;
}

function Harness({
  seen,
  upload = refuse,
  announce = () => undefined,
  initial = seen.site,
}: Readonly<HarnessProps>) {
  const [site, setSite] = useState(initial);
  return (
    <SeoPanel
      locale="pt-BR"
      site={site}
      change={(operation) => {
        const next = operation(site);
        if (next === site) return false;
        seen.site = next;
        setSite(next);
        return true;
      }}
      onDone={() => undefined}
      announce={announce}
      upload={upload}
    />
  );
}

async function openPanel(props: HarnessProps) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole('button', { name: 'Busca e compartilhamento' }));
  return user;
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const fresh = (changes: Partial<Site['meta']> = {}): { site: Site } => {
  const site = defaultSite('Loja', 'pt-BR');
  return { site: { ...site, meta: { ...site.meta, ...changes } } };
};

afterEach(cleanup);

describe('search and sharing panel', () => {
  it('starts closed and opens from its title', async () => {
    render(<Harness seen={fresh()} />);
    const button = screen.getByRole('button', { name: 'Busca e compartilhamento' });

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('textbox', { name: 'Título da página' })).toBeNull();

    await userEvent.setup().click(button);

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(field('Título da página').value).toBe('Loja');
    expect(field('Descrição da página').value).toBe('');
  });

  it('counts the characters of the title while typing', async () => {
    const seen = fresh();
    const user = await openPanel({ seen });

    expect(screen.getByText('4 de 70 caracteres')).toBeTruthy();
    await user.type(field('Título da página'), 's');
    expect(screen.getByText('5 de 70 caracteres')).toBeTruthy();

    fireEvent.change(field('Título da página'), { target: { value: 'Café 😀' } });

    expect(screen.getByText('6 de 70 caracteres')).toBeTruthy();
    expect(seen.site.meta.title).toBe('Café 😀');
  });

  it('keeps the title between 1 and 70 characters', async () => {
    const seen = fresh();
    await openPanel({ seen });
    const input = field('Título da página');

    fireEvent.change(input, { target: { value: 'a'.repeat(LIMITS.metaTitle) } });
    expect(seen.site.meta.title).toHaveLength(LIMITS.metaTitle);

    fireEvent.change(input, { target: { value: 'b'.repeat(LIMITS.metaTitle + 1) } });
    expect(seen.site.meta.title).toBe('a'.repeat(LIMITS.metaTitle));
    expect(screen.getByText(`Use no máximo ${String(LIMITS.metaTitle)} caracteres.`)).toBeTruthy();

    fireEvent.change(input, { target: { value: '   ' } });
    expect(seen.site.meta.title).toBe('a'.repeat(LIMITS.metaTitle));
    expect(screen.getByText('Preencha este campo.')).toBeTruthy();
  });

  it('keeps the description between 0 and 160 characters', async () => {
    const seen = fresh({ description: 'Antes' });
    await openPanel({ seen });
    const input = field('Descrição da página');

    fireEvent.change(input, { target: { value: 'é'.repeat(LIMITS.metaDescription) } });
    expect(seen.site.meta.description).toHaveLength(LIMITS.metaDescription);
    expect(screen.getByText(/^160 de 160 caracteres/)).toBeTruthy();

    fireEvent.change(input, { target: { value: 'é'.repeat(LIMITS.metaDescription + 1) } });
    expect(seen.site.meta.description).toHaveLength(LIMITS.metaDescription);
    expect(screen.getByText(/^161 de 160 caracteres/)).toBeTruthy();

    fireEvent.change(input, { target: { value: '' } });
    expect(seen.site.meta.description).toBe('');
  });

  it('turns a line break typed in the description into a space', async () => {
    const seen = fresh();
    await openPanel({ seen });

    fireEvent.change(field('Descrição da página'), { target: { value: 'Uma\nduas' } });

    expect(seen.site.meta.description).toBe('Uma duas');
  });

  it('keeps text as text, markup included', async () => {
    const seen = fresh();
    await openPanel({ seen });

    fireEvent.change(field('Título da página'), { target: { value: '<b>Oi</b> & tchau' } });

    expect(seen.site.meta.title).toBe('<b>Oi</b> & tchau');
  });

  it('hides the site from search engines and shows it again', async () => {
    const seen = fresh();
    const user = await openPanel({ seen });
    const toggle = screen.getByRole('switch', { name: 'Esconder dos buscadores' });

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    await user.click(toggle);
    expect(seen.site.meta.noindex).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    await user.click(toggle);
    expect('noindex' in seen.site.meta).toBe(false);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('uploads the share image for its own use and shows it', async () => {
    const seen = fresh();
    const announce = vi.fn();
    const upload = vi.fn<UploadImage>(() => Promise.resolve({ type: 'uploaded', key: KEY }));
    const user = await openPanel({ seen, upload, announce });
    const file = new File(['x'], 'share.png', { type: 'image/png' });

    await user.upload(screen.getByLabelText('Enviar imagem de compartilhamento'), file);

    expect(upload).toHaveBeenCalledWith(file, 'share');
    expect(seen.site.meta.ogImage).toBe(KEY);
    expect(document.querySelector('img')?.getAttribute('src')).toBe('/_img/abcdefghij.jpg');
    expect(screen.getByLabelText('Trocar imagem de compartilhamento')).toBeTruthy();
    expect(announce).toHaveBeenCalledWith('Imagem aplicada');
  });

  it('explains a refused upload and keeps the current image', async () => {
    const seen = fresh({ ogImage: KEY });
    const user = await openPanel({ seen });

    await user.upload(
      screen.getByLabelText('Trocar imagem de compartilhamento'),
      new File(['x'], 'x.png', { type: 'image/png' }),
    );

    expect(screen.getByRole('alert').textContent).toContain('não é uma imagem');
    expect(seen.site.meta.ogImage).toBe(KEY);
  });

  it('removes the share image, announces it and moves focus to the group', async () => {
    const seen = fresh({ ogImage: KEY });
    const announce = vi.fn();
    const user = await openPanel({ seen, announce });

    await user.click(screen.getByRole('button', { name: 'Remover imagem de compartilhamento' }));

    expect('ogImage' in seen.site.meta).toBe(false);
    expect(document.querySelector('img')).toBeNull();
    expect(announce).toHaveBeenCalledWith('Imagem de compartilhamento removida.');
    expect(document.activeElement).toBe(
      screen.getByRole('group', { name: 'Imagem de compartilhamento' }),
    );
    expect(screen.queryByRole('button', { name: 'Remover imagem de compartilhamento' })).toBeNull();
  });
});
