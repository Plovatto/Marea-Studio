import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purposeOf, setPurpose } from '../../../lib/purpose.ts';
import type { Publish } from '../publish/index.ts';
import { open, site } from '../render-editor.tsx';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

const saving = () =>
  vi.fn((_site: unknown, rev: number) => Promise.resolve({ type: 'saved' as const, rev: rev + 1 }));

async function openPanel(props: Parameters<typeof open>[0] = {}) {
  const user = open(props);
  await user.click(screen.getByRole('tab', { name: 'Aparência' }));
  await user.click(screen.getByRole('button', { name: 'Objetivo e vibe' }));
  return user;
}

describe('purpose of the site', () => {
  it('reads and writes goals and vibe without leaving empty fields behind', () => {
    const chosen = setPurpose(site, { goals: ['sell', 'book'], vibe: 'warm' });

    expect(chosen.meta).toMatchObject({ goals: ['sell', 'book'], vibe: 'warm' });
    expect(purposeOf(chosen)).toEqual({ goals: ['sell', 'book'], vibe: 'warm' });
    expect(setPurpose(chosen, { goals: [] })).toEqual(site);
    expect(JSON.stringify(setPurpose(chosen, { goals: [] }))).toBe(JSON.stringify(site));
  });
});

describe('editing goals and vibe in the site panel', () => {
  it('starts closed in the appearance tab and shows what the site has', async () => {
    const chosen = setPurpose(site, { goals: ['inform'], vibe: 'premium' });
    const user = open({ site: chosen });
    await user.click(screen.getByRole('tab', { name: 'Aparência' }));

    expect(screen.queryByRole('radio', { name: /^Premium/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Objetivo e vibe' }));

    expect(screen.getByRole('button', { name: 'Informar' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Premium/ }).checked).toBe(true);
  });

  it('limits to two goals with a visible message', async () => {
    const user = await openPanel();

    await user.click(screen.getByRole('button', { name: 'Vender' }));
    await user.click(screen.getByRole('button', { name: 'Agendar' }));

    expect(screen.getByText('Você já marcou 2. Desmarque um para trocar.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Outro' }).disabled).toBe(true);
  });

  it('saves the choices with the rev and keeps them through the next save', async () => {
    const send = saving();
    const publish = vi.fn<Publish>(() => Promise.resolve({ type: 'published' }));
    const user = await openPanel({ send, publish });

    await user.click(screen.getByRole('button', { name: 'Divulgar evento' }));
    await user.click(screen.getByRole('radio', { name: /^Natural/ }));
    await user.click(screen.getByRole('button', { name: 'Publicar' }));

    expect(send).toHaveBeenCalledTimes(1);
    const [sentSite, sentRev] = send.mock.calls[0] ?? [];
    expect(sentRev).toBe(1);
    expect(sentSite).toMatchObject({ meta: { goals: ['event'], vibe: 'natural' } });
    expect(publish).toHaveBeenCalledWith(2);
  });

  it('clears the vibe and undoes a goal', async () => {
    const user = await openPanel({ site: setPurpose(site, { goals: ['sell'], vibe: 'creative' }) });

    await user.click(screen.getByRole('button', { name: 'Sem preferência' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Criativa/ }).checked).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Vender' }));
    expect(screen.getByRole('button', { name: 'Vender' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    await user.keyboard('{Control>}z{/Control}');

    const group = screen.getByRole('group', { name: /Objetivo da página/ });
    expect(within(group).getByRole('button', { name: 'Vender' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});
