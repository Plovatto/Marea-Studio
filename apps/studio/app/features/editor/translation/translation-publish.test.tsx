import { translateError } from '@marea/i18n';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Publish, Translated } from '../publish/index.ts';
import { found, open } from '../render-editor.tsx';
import { fullEntries, sourceFields, translating } from './translation-fixture.ts';

afterEach(cleanup);

const stored = { en: fullEntries('EN') };
const total = sourceFields().length;
const publishButton = () => screen.getByRole('button', { name: 'Publicar' });
const hide = () => {
  const aside = within(found(document.querySelector('aside')));
  return found(aside.getAllByRole('button', { name: 'Ocultar' })[0]);
};

const adopted = (languages: Translated['languages'] = {}): Publish =>
  vi.fn<Publish>(() =>
    Promise.resolve({ type: 'published', translated: { rev: 5, languages, translations: stored } }),
  );

const saving = () =>
  vi.fn((_site: unknown, rev: number) => Promise.resolve({ type: 'saved' as const, rev: rev + 1 }));

async function openPanel(user: ReturnType<typeof open>) {
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Tradução do site' }));
}

describe('publishing with the translation app', () => {
  it('adopts the new rev and the stored translations, so the next save does not conflict or erase them', async () => {
    const publish = vi.fn<Publish>().mockResolvedValueOnce({
      type: 'published',
      translated: { rev: 5, languages: {}, translations: stored },
    });
    publish.mockResolvedValue({ type: 'published' });
    const send = saving();
    const user = open({ site: translating(['en']), publish, send });

    await user.click(publishButton());

    expect(publish).toHaveBeenNthCalledWith(1, 1);
    expect(screen.getByText('Publicado')).toBeTruthy();
    await user.click(hide());
    await user.click(publishButton());

    expect(send).toHaveBeenCalledTimes(1);
    const [sentSite, sentRev] = send.mock.calls[0] ?? [];
    expect(sentRev).toBe(5);
    expect(sentSite).toMatchObject({ translations: stored });
    expect(publish).toHaveBeenNthCalledWith(2, 6);
  });

  it('keeps the translations when the owner undoes an edit made after the publish', async () => {
    const publish = adopted();
    const send = saving();
    const user = open({ site: translating(['en']), publish, send });

    await user.click(publishButton());
    await user.click(hide());
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByText('Publicado')).toBeTruthy();
    await user.click(publishButton());

    expect(send).not.toHaveBeenCalled();
    expect(publish).toHaveBeenNthCalledWith(2, 5);
  });

  it('shows the estimate before publishing and nothing when no text changed', () => {
    open({ site: translating(['en']) });

    expect(screen.getByText(/Tradução ao publicar: \d+ caracteres/)).toBeTruthy();
    cleanup();
    open({ site: translating(['en'], stored) });

    expect(screen.queryByText(/Tradução ao publicar/)).toBeNull();
  });
});

describe('an edit made while the publish runs', () => {
  it('keeps a translation typed and saved meanwhile, even though the server answer lacks it', async () => {
    let finish: () => void = () => undefined;
    const publish = vi.fn<Publish>(
      () =>
        new Promise((resolve) => {
          finish = () => {
            resolve({
              type: 'published',
              translated: { rev: 5, languages: {}, translations: stored },
            });
          };
        }),
    );
    const user = open({ site: translating(['en']), publish });
    await user.click(publishButton());
    await openPanel(user);
    await user.click(screen.getByRole('button', { name: /Revisar textos/ }));
    const [first] = screen.getAllByRole<HTMLInputElement>('textbox', {
      name: 'Tradução em English',
    });
    await user.type(found(first), 'Mine');
    await user.click(found(screen.getAllByRole('button', { name: 'Salvar texto' })[0]));

    finish();
    await screen.findByText('Há mudanças não publicadas');
    await user.click(screen.getByRole('radio', { name: 'Todos' }));

    const [after] = screen.getAllByRole<HTMLInputElement>('textbox', {
      name: 'Tradução em English',
    });
    expect(found(after).value).toBe('Mine');
    expect(screen.getAllByText('Escrito por você').length).toBeGreaterThan(0);
  });
});

describe('language that is offline or pending', () => {
  it('tells which language is offline and why, and retries with the publish button', async () => {
    const publish = vi.fn<Publish>().mockResolvedValueOnce({
      type: 'published',
      translated: {
        rev: 5,
        languages: { en: { state: 'offline', reason: 'ai.exhausted', done: 1, total } },
        translations: stored,
      },
    });
    publish.mockResolvedValue({
      type: 'published',
      translated: {
        rev: 6,
        languages: { en: { state: 'public', done: total, total } },
        translations: stored,
      },
    });
    const user = open({ site: translating(['en']), publish });
    await user.click(publishButton());
    await openPanel(user);

    const notice = within(screen.getByRole('alert'));
    expect(notice.getByText('Idioma fora do ar: retradução pendente.')).toBeTruthy();
    expect(notice.getByText(`Motivo: ${translateError('pt-BR', 'ai.exhausted')}`)).toBeTruthy();
    expect(screen.getByText('Fora do ar')).toBeTruthy();

    await user.click(notice.getByRole('button', { name: 'Tentar de novo' }));

    expect(publish).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Público')).toBeTruthy();
  });

  it('explains a pending language with its own reason', async () => {
    const publish = adopted({
      en: { state: 'pending', reason: 'translation.batch_limit', done: 0, total },
    });
    const user = open({ site: translating(['en']), publish });
    await user.click(publishButton());
    await openPanel(user);

    expect(screen.getByText('Tradução pendente: este idioma ainda não está no ar.')).toBeTruthy();
    expect(
      screen.getByText(`Motivo: ${translateError('pt-BR', 'translation.batch_limit')}`),
    ).toBeTruthy();
    expect(screen.getByText('Pendente')).toBeTruthy();
  });

  it('falls back to the incomplete language reason when the server gave none', async () => {
    const publish = adopted({ en: { state: 'offline', done: 0, total } });
    const user = open({ site: translating(['en']), publish });
    await user.click(publishButton());
    await openPanel(user);

    expect(
      screen.getByText(`Motivo: ${translateError('pt-BR', 'translation.language_incomplete')}`),
    ).toBeTruthy();
  });
});
