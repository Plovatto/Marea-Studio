import { createTranslator, phone, studio } from '@marea/i18n';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HINTS_KEY } from '../shared/index.ts';
import { found, open, site } from '../render-editor.tsx';

const say = createTranslator(studio);
const tPhone = createTranslator(phone);

const hero = site.sections[0];
const title = (hero?.content as { title: string }).title;

const bar = () => screen.queryByRole('navigation', { name: 'Ferramentas do editor' });
const tool = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Ferramentas do editor' })).getByRole('button', {
    name,
  });
const heading = () => within(screen.getByTestId('canvas')).getByRole('heading', { level: 1 });
const moveBar = () => document.querySelector<HTMLElement>('[data-move-bar]');
const action = (id: string) => document.querySelector<HTMLElement>(`[data-action="${id}"]`);
const top = () => screen.getByRole('banner', { name: 'Barra do site' });

const touch = (element: Element) => {
  fireEvent.pointerDown(element, {
    pointerType: 'touch',
    isPrimary: true,
    clientX: 5,
    clientY: 5,
  });
};

async function pickFreeElement(user: ReturnType<typeof open>) {
  await user.click(tool('Adicionar'));
  const dialog = screen.getByRole('dialog', { name: 'Adicionar' });
  await user.click(within(dialog).getAllByTitle(say('pt-BR', 'freeAddHint'))[0] ?? dialog);
  return found(document.querySelector<HTMLElement>('[data-free-id]'));
}

beforeEach(() => {
  Object.assign(window, { innerWidth: 390 });
  window.history.replaceState(null, '', '/');
  window.localStorage.setItem(HINTS_KEY, 'seen');
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  Object.assign(window, { innerWidth: 1024 });
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('first-run hints', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const hints = () => screen.queryByRole('region', { name: tPhone('pt-BR', 'hintsTitle') });

  it('walks three short steps and remembers that they were seen', async () => {
    const user = open();
    const region = within(found(hints()));
    expect(region.getByRole('heading', { name: tPhone('pt-BR', 'hint1Title') })).toBeTruthy();
    await user.click(region.getByRole('button', { name: tPhone('pt-BR', 'hintNext') }));
    expect(region.getByRole('heading', { name: tPhone('pt-BR', 'hint2Title') })).toBeTruthy();
    await user.click(region.getByRole('button', { name: tPhone('pt-BR', 'hintNext') }));
    expect(region.getByRole('heading', { name: tPhone('pt-BR', 'hint3Title') })).toBeTruthy();
    await user.click(region.getByRole('button', { name: tPhone('pt-BR', 'hintDone') }));
    expect(hints()).toBeNull();
    expect(window.localStorage.getItem(HINTS_KEY)).toBe('seen');
  });

  it('does not come back once it was closed, and does not hide the page or the bar', async () => {
    const user = open();
    expect(bar()).not.toBeNull();
    expect(screen.getByTestId('canvas')).toBeTruthy();
    await user.click(
      within(found(hints())).getByRole('button', { name: tPhone('pt-BR', 'close') }),
    );
    cleanup();
    open();
    expect(hints()).toBeNull();
  });

  it('opens again from the help button in the more menu', async () => {
    window.localStorage.setItem(HINTS_KEY, 'seen');
    const user = open();
    expect(hints()).toBeNull();
    await user.click(within(top()).getByRole('button', { name: tPhone('pt-BR', 'more') }));
    await user.click(
      within(screen.getByRole('dialog', { name: tPhone('pt-BR', 'menu') })).getByRole('button', {
        name: tPhone('pt-BR', 'help'),
      }),
    );
    expect(screen.queryByRole('dialog', { name: tPhone('pt-BR', 'menu') })).toBeNull();
    expect(hints()).not.toBeNull();
  });
});

describe('the actions of the picked item', () => {
  it('replaces the floating bar of a text with buttons at the bottom of the page', async () => {
    const user = open();
    await user.click(heading());
    expect(screen.queryByRole('toolbar')).toBeNull();
    const group = screen.getByRole('group', { name: 'Ações de Título' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toContain('Editar');
    expect(group.closest('[data-edit-ui]')).not.toBeNull();
  });

  it('edits a text in a sheet with Save and Cancel, and keeps the page text visible', async () => {
    const user = open();
    await user.click(heading());
    await user.click(
      within(screen.getByRole('group', { name: 'Ações de Título' })).getByRole('button', {
        name: 'Editar',
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Editar Título' });
    expect(heading().getAttribute('data-picked')).toBe('editing');
    expect(dialog.hasAttribute('data-text-sheet')).toBe(true);
    await user.type(within(dialog).getByRole('textbox'), ' novo');
    await waitFor(() => {
      expect(heading().textContent).toBe(`${title} novo`);
    });
    await user.click(within(dialog).getByRole('button', { name: tPhone('pt-BR', 'cancel') }));
    expect(screen.queryByRole('dialog', { name: 'Editar Título' })).toBeNull();
    expect(heading().textContent).toBe(title);
    expect(screen.getByRole('button', { name: 'Desfazer' })).toHaveProperty('disabled', true);
  });

  it('saves the text from the sheet', async () => {
    const user = open();
    await user.dblClick(heading());
    const dialog = screen.getByRole('dialog', { name: 'Editar Título' });
    await user.type(within(dialog).getByRole('textbox'), '!');
    await user.click(within(dialog).getByRole('button', { name: tPhone('pt-BR', 'save') }));
    expect(screen.queryByRole('dialog', { name: 'Editar Título' })).toBeNull();
    expect(heading().textContent).toBe(`${title}!`);
    expect(screen.getByRole('button', { name: 'Desfazer' })).toHaveProperty('disabled', false);
  });

  it('keeps the context menu for pasting in the text sheet, and hides it on the page', async () => {
    const user = open();
    expect(fireEvent.contextMenu(heading())).toBe(false);
    await user.dblClick(heading());
    const dialog = screen.getByRole('dialog', { name: 'Editar Título' });
    expect(fireEvent.contextMenu(within(dialog).getByRole('textbox'))).toBe(true);
  });

  it('lists what a free element can do and names its layers', async () => {
    const user = open();
    await pickFreeElement(user);
    const ids = Array.from(document.querySelectorAll('[data-action]')).map((node) =>
      node.getAttribute('data-action'),
    );
    expect(ids).toEqual(expect.arrayContaining(['style', 'animate', 'move', 'front', 'back']));
    expect(ids).toEqual(expect.arrayContaining(['duplicate', 'remove']));
    expect(action('move')?.textContent).toBe(tPhone('pt-BR', 'moveStart'));
  });
});

describe('move mode', () => {
  it('swaps the bottom bar for Done and Cancel and freezes the top bar', async () => {
    const user = open();
    await pickFreeElement(user);
    await user.click(found(action('move')));
    expect(moveBar()).not.toBeNull();
    expect(bar()).toBeNull();
    expect(top().closest('[inert]')).not.toBeNull();
    const group = within(found(moveBar()));
    expect(group.getAllByRole('button')).toHaveLength(6);
    expect(group.getByRole('button', { name: tPhone('pt-BR', 'nudgeLeft') })).toBeTruthy();
    expect(group.getByRole('button', { name: tPhone('pt-BR', 'moveDone') })).toBe(
      document.activeElement,
    );
    expect(document.querySelector('[data-action]')).toBeNull();
  });

  it('does not undo or redo from the keyboard while the mode is on', async () => {
    const user = open();
    await pickFreeElement(user);
    await user.click(found(action('move')));
    const before = document.querySelector('[data-free-id]');
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'y', ctrlKey: true });
    expect(moveBar()).not.toBeNull();
    expect(document.querySelector('[data-free-id]')).toBe(before);
    await user.click(
      within(found(moveBar())).getByRole('button', { name: tPhone('pt-BR', 'moveCancel') }),
    );
    expect(moveBar()).toBeNull();
  });

  it('ends with Done and with Cancel, and gives the bottom bar back', async () => {
    const user = open();
    await pickFreeElement(user);
    for (const label of ['moveDone', 'moveCancel'] as const) {
      await user.click(found(action('move')));
      await user.click(
        within(found(moveBar())).getByRole('button', { name: tPhone('pt-BR', label) }),
      );
      expect(moveBar()).toBeNull();
      expect(bar()).not.toBeNull();
      await waitFor(() => {
        expect(document.activeElement).toBe(action('move'));
      });
    }
  });

  it('starts on a long press, swallows the click that follows and ignores other taps', async () => {
    const user = open();
    const element = await pickFreeElement(user);
    vi.useFakeTimers();
    touch(element);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(moveBar()).not.toBeNull();
    fireEvent.pointerUp(element, { pointerType: 'touch', isPrimary: true });
    fireEvent.click(element);
    expect(moveBar()).not.toBeNull();
    fireEvent.click(heading());
    expect(moveBar()).not.toBeNull();
    expect(document.querySelector('[data-free-picked]')).not.toBeNull();
  });

  it('does not start when the finger moves or lifts before the hold time', async () => {
    const user = open();
    const element = await pickFreeElement(user);
    vi.useFakeTimers();
    touch(element);
    fireEvent.pointerMove(element, {
      pointerType: 'touch',
      isPrimary: true,
      clientX: 40,
      clientY: 5,
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(moveBar()).toBeNull();
    touch(element);
    fireEvent.pointerUp(element, { pointerType: 'touch', isPrimary: true });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(moveBar()).toBeNull();
  });

  it('cancels on Escape', async () => {
    const user = open();
    await pickFreeElement(user);
    await user.click(found(action('move')));
    await user.keyboard('{Escape}');
    expect(moveBar()).toBeNull();
    expect(bar()).not.toBeNull();
  });
});
