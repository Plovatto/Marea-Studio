import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { found, open } from './render-editor.tsx';

const gate = vi.hoisted(() => {
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return {
    opened,
    release: () => {
      release();
    },
  };
});

vi.mock('./lazy-panels.tsx', async (importOriginal) => {
  const original = await importOriginal<typeof import('./lazy-panels.tsx')>();
  const { lazyPanel } = await import('./lazy-panel.tsx');
  const held = lazyPanel(async () => {
    await gate.opened;
    const { Inspector } = await import('./inspector.tsx');
    return Inspector;
  });
  return { ...original, Inspector: held.Panel };
});

afterEach(cleanup);

const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const row = (index: number) => within(found(rows()[index]));
const names = () => rows().map((item) => item.querySelector('button')?.textContent);
const pressed = () => row(0).getByRole('button', { name: 'Topo' }).getAttribute('aria-pressed');

describe('editor with a side panel that has not loaded yet', () => {
  it('keeps selecting, undoing and deselecting, then shows the panel when it arrives', async () => {
    const user = open();

    await act(async () => {
      await user.click(row(1).getByRole('button', { name: 'Benefícios' }));
    });
    expect(screen.getByRole('status', { name: 'Carregando…' })).toBeTruthy();
    expect(screen.queryAllByLabelText('Título')).toHaveLength(0);

    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect(names()[0]).toBe('Benefícios');
    await user.keyboard('{Control>}z{/Control}');
    expect(names()[0]).toBe('Topo');

    await user.click(row(0).getByRole('button', { name: 'Topo' }));
    expect(pressed()).toBe('true');
    await user.keyboard('{Escape}');
    expect(pressed()).toBe('false');

    await act(async () => {
      await user.click(row(1).getByRole('button', { name: 'Benefícios' }));
    });
    await act(async () => {
      gate.release();
      await gate.opened;
    });

    expect((await screen.findAllByLabelText('Título')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('status', { name: 'Carregando…' })).toBeNull();
  });
});
