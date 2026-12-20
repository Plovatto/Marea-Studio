import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { DEVICE_WIDTHS } from './layout-prefs.ts';
import { found, open, site } from './render-editor.tsx';

const canvas = () => within(screen.getByTestId('canvas'));
const panel = () => within(found(document.querySelectorAll('aside')[1]));
const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');
const rowPressed = (index: number) =>
  within(found(rows()[index])).getAllByRole('button')[0]?.getAttribute('aria-pressed');
const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const undoButton = () => screen.getByRole('button', { name: 'Desfazer' });

const hero = site.sections[0];
const title = (hero?.content as { title: string }).title;
const ctaButton = () => found(document.querySelector<HTMLElement>('[data-field="cta"]'));
const heading = () => canvas().getByRole('heading', { level: 1 });
const textbox = (name: string) => screen.getByRole('textbox', { name });
const panelTitle = () => panel().getAllByLabelText('Título')[0] as HTMLInputElement;

async function typeInTitle() {
  const user = open();
  await user.dblClick(heading());
  await user.type(textbox('Editar Título'), ' novo');
  await waitFor(() => {
    expect(heading().textContent).toBe(`${title} novo`);
  });
  return user;
}

let errors: MockInstance;

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  errors.mockRestore();
});

describe('selecting parts in the page', () => {
  it('selects a text part with one click, shows its bar and keeps the section selected', async () => {
    const user = open();

    await user.click(heading());

    expect(rowPressed(0)).toBe('true');
    expect(heading().getAttribute('data-picked')).toBe('true');
    expect(screen.getByRole('toolbar', { name: 'Ações de Título' })).toBeTruthy();
    expect(announced()).toBe('Selecionado: Título.');
  });

  it('never follows a button link, and offers the texts tab instead of editing the label', async () => {
    const user = open();

    await user.click(ctaButton());

    expect(window.location.hash).toBe('');
    const bar = within(screen.getByRole('toolbar', { name: 'Ações de Texto do botão principal' }));
    expect(bar.getByRole('button', { name: 'Textos' })).toBeTruthy();
    expect(bar.queryByRole('button', { name: 'Editar' })).toBeNull();
    await user.dblClick(ctaButton());
    expect(screen.queryByRole('textbox', { name: /^Editar/ })).toBeNull();
  });

  it('releases the part with Esc first and the section with the next Esc', async () => {
    const user = open();

    await user.click(heading());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(rowPressed(0)).toBe('true');
    await user.keyboard('{Escape}');
    expect(rowPressed(0)).toBe('false');
  });

  it('releases the part when the section background is clicked, and the section when the page background is', async () => {
    const user = open();

    await user.click(heading());
    await user.click(found(document.querySelector('section.mb-section')));
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(rowPressed(0)).toBe('true');
    await user.click(screen.getByTestId('canvas'));
    expect(rowPressed(0)).toBe('false');
  });

  it('moves the part to another section when a part of that section is clicked', async () => {
    const user = open();

    await user.click(heading());
    await user.click(found(canvas().getAllByRole('heading', { level: 2 })[0]));

    expect(rowPressed(0)).toBe('false');
    expect(rowPressed(1)).toBe('true');
    expect(screen.getByRole('toolbar', { name: 'Ações de Título' })).toBeTruthy();
  });

  it('draws no console error while selecting and editing', async () => {
    const user = open();

    await user.click(heading());
    await user.dblClick(heading());
    await user.keyboard('{Escape}');

    expect(errors).not.toHaveBeenCalled();
  });
});

describe('editing text in place', () => {
  it('opens a named text box with the current text on double click', async () => {
    const user = open();

    await user.dblClick(heading());

    const box = textbox('Editar Título') as HTMLTextAreaElement;
    expect(box.value).toBe(title);
    expect(document.activeElement).toBe(box);
    expect(heading().getAttribute('data-picked')).toBe('editing');
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(announced()).toBe('Editando Título. Enter confirma, Esc cancela.');
  });

  it('opens on a second click on the selected part, like the mockup', async () => {
    const user = open();

    await user.click(heading());
    await user.click(heading());

    expect(textbox('Editar Título')).toBeTruthy();
  });

  it('writes to the page and the side panel while typing, and commits with Enter', async () => {
    const user = await typeInTitle();
    expect(panelTitle().value).toBe(`${title} novo`);
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
    expect(document.activeElement).toBe(heading());
    expect(heading().textContent).toBe(`${title} novo`);
    expect(announced()).toBe('Edição de Título concluída.');
  });

  it('is one undo step for the whole field', async () => {
    const user = open();
    await user.dblClick(heading());
    await user.type(textbox('Editar Título'), ' novo');
    await user.keyboard('{Enter}');

    await user.click(undoButton());

    expect(heading().textContent).toBe(title);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('cancels with Esc and leaves no trace in the text or in the history', async () => {
    const user = await typeInTitle();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
    expect(heading().textContent).toBe(title);
    expect(panelTitle().value).toBe(title);
    expect(undoButton()).toHaveProperty('disabled', true);
    expect(document.activeElement).toBe(heading());
    expect(announced()).toBe('Edição de Título cancelada.');
  });

  it('cancels before anything reached the page without touching the text', async () => {
    const user = open();
    await user.dblClick(heading());
    await user.keyboard('x{Escape}');

    expect(heading().textContent).toBe(title);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('commits when the focus leaves the box', async () => {
    const user = open();
    await user.dblClick(heading());
    await user.type(textbox('Editar Título'), '!');

    await user.click(screen.getByRole('tab', { name: 'Fundo' }));

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
    expect(heading().textContent).toBe(`${title}!`);
  });

  it('pastes as plain text: no markup becomes an element and a single-line field loses its breaks', async () => {
    const user = open();
    await user.dblClick(heading());
    const box = textbox('Editar Título') as HTMLTextAreaElement;

    await user.clear(box);
    await user.paste('a\nb <i>x</i>');
    await user.keyboard('{Enter}');

    expect(heading().textContent).toBe('a b <i>x</i>');
    expect(heading().querySelector('i')).toBeNull();
  });

  it('shows why a value is refused and keeps the last valid text, like the side panel', async () => {
    const user = open();
    await user.dblClick(heading());

    await user.paste('x'.repeat(130));

    expect(screen.getByRole('alert').textContent).toBe('Use no máximo 120 caracteres.');
    expect(textbox('Editar Título').getAttribute('aria-invalid')).toBe('true');
    await user.keyboard('{Enter}');
    expect(heading().textContent).toBe(title);
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('closes the box without error when the section is removed while editing', async () => {
    const user = open();
    await user.dblClick(heading());

    await user.click(within(found(rows()[0])).getByRole('button', { name: 'Remover' }));

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
    expect(rows()).toHaveLength(5);
    expect(errors).not.toHaveBeenCalled();
  });

  it('closes the box when the section is hidden while editing', async () => {
    const user = open();
    await user.dblClick(heading());

    await user.click(within(found(rows()[0])).getByRole('button', { name: 'Ocultar' }));

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
    expect(canvas().queryByRole('heading', { level: 1 })).toBeNull();
  });
});

describe('taking a part off the page', () => {
  it('removes it from the bar, announces it and brings it back from the panel', async () => {
    const user = open();
    await user.click(heading());

    await user.click(screen.getByRole('button', { name: 'Tirar da página: Título' }));

    expect(canvas().queryByRole('heading', { level: 1 })).toBeNull();
    expect(announced()).toContain('Título tirado da página.');
    expect(screen.queryByRole('toolbar')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Mostrar título' }));
    expect(heading().textContent).toBe(title);
    expect(screen.queryByText('Partes tiradas desta seção')).toBeNull();
  });

  it('is one undo step', async () => {
    const user = open();
    await user.click(heading());
    await user.click(screen.getByRole('button', { name: 'Tirar da página: Título' }));

    await user.click(undoButton());

    expect(heading().textContent).toBe(title);
  });
});

describe('keyboard', () => {
  const selectHero = (user: ReturnType<typeof open>) =>
    user.click(found(within(found(rows()[0])).getAllByRole('button')[0]));

  it('makes the parts of the selected section tab stops and no other', async () => {
    const user = open();

    await selectHero(user);

    const stops = Array.from(document.querySelectorAll('[data-field][tabindex="0"]'));
    expect(stops.length).toBeGreaterThan(0);
    expect(stops.every((stop) => stop.closest('section')?.id === hero?.id)).toBe(true);
  });

  it('selects on focus, edits with F2, commits with Enter and removes with Delete', async () => {
    const user = open();
    await selectHero(user);

    heading().focus();
    await waitFor(() => {
      expect(screen.getByRole('toolbar', { name: 'Ações de Título' })).toBeTruthy();
    });
    await user.keyboard('{F2}');
    await user.keyboard(' teclado{Enter}');

    expect(heading().textContent).toBe(`${title} teclado`);
    expect(document.activeElement).toBe(heading());
    await user.keyboard('{Enter}');
    expect(textbox('Editar Título')).toBeTruthy();
    await user.keyboard('{Escape}');
    await user.keyboard('{Delete}');
    expect(canvas().queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('reaches the bar buttons and runs them with Enter', async () => {
    const user = open();
    await user.click(heading());

    screen.getByRole('button', { name: 'Editar' }).focus();
    await user.keyboard('{Enter}');

    expect(textbox('Editar Título')).toBeTruthy();
  });

  it('keeps Enter and F2 harmless on the page when nothing is a part', async () => {
    const user = open();

    await user.keyboard('{Enter}{F2}');

    expect(screen.queryByRole('textbox', { name: /Editar/ })).toBeNull();
  });
});

const pause = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 80);
  });

const tabSelected = (name: string) =>
  screen.getByRole('tab', { name }).getAttribute('aria-selected') === 'true';

describe('as the mockup does it', () => {
  it('shows the toast text when a part is removed and takes it away after 2.4 s', async () => {
    const user = open();
    await user.click(heading());

    await user.click(screen.getByRole('button', { name: 'Tirar da página: Título' }));

    expect(
      screen.getByText('Tirado da página. Para trazer de volta: aba Textos › Mostrar'),
    ).toBeTruthy();
    await waitFor(
      () => {
        expect(
          screen.queryByText('Tirado da página. Para trazer de volta: aba Textos › Mostrar'),
        ).toBeNull();
      },
      { timeout: 4000 },
    );
  });

  it('moves the focus to the restored part and announces it', async () => {
    const user = open();
    await user.click(heading());
    await user.click(screen.getByRole('button', { name: 'Tirar da página: Título' }));

    await user.click(screen.getByRole('button', { name: 'Mostrar título' }));

    expect(document.activeElement).toBe(heading());
    expect(announced()).toBe('título voltou para a página.');
  });

  it('moves the focus to a restore button when no part is left to focus', async () => {
    const user = open();
    await user.click(found(within(found(rows()[0])).getAllByRole('button')[0]));
    heading().focus();

    for (
      let guard = 0;
      guard < 12 && document.querySelector('#hero000001 [data-field]');
      guard += 1
    ) {
      await user.keyboard('{Delete}{Delete}');
    }

    expect(document.querySelector('#hero000001 [data-field]')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-restore')).toBe(true);
  });

  it('opens the texts tab for a text part and the items tab for an item part', async () => {
    const user = open();

    await user.click(found(canvas().getAllByRole('heading', { level: 3 })[0]));
    expect(tabSelected('Itens')).toBe(true);
    await user.click(heading());
    expect(tabSelected('Textos')).toBe(true);
  });

  it('selects an item text without a bar or a text box, and a second click unselects the section', async () => {
    const user = open();
    const card = () => found(canvas().getAllByRole('heading', { level: 3 })[0]);

    await user.click(card());
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(rowPressed(1)).toBe('true');
    await user.click(card());
    expect(screen.queryByRole('textbox', { name: /^Editar/ })).toBeNull();
    expect(rowPressed(1)).toBe('false');
  });

  it('unselects the section with a second click on a selected button', async () => {
    const user = open();

    await user.click(ctaButton());
    await user.click(ctaButton());

    expect(rowPressed(0)).toBe('false');
    expect(screen.queryByRole('textbox', { name: /^Editar/ })).toBeNull();
  });

  it('goes back to the texts tab when an edit starts', async () => {
    const user = open();
    await user.click(found(canvas().getAllByRole('heading', { level: 3 })[0]));

    await user.dblClick(found(canvas().getAllByRole('heading', { level: 2 })[0]));

    expect(tabSelected('Textos')).toBe(true);
  });

  it('gives every tab stop of the selected section a localized hint', async () => {
    const user = open();
    await user.click(heading());

    const stops = Array.from(document.querySelectorAll('[data-field][tabindex="0"]'));
    const ids = new Set(stops.map((stop) => stop.getAttribute('aria-describedby')));
    expect(ids.size).toBe(1);
    const hint = document.getElementById([...ids][0] ?? '');
    expect(hint?.textContent).toContain('Alt+F10');
  });

  it('reaches the bar with Alt+F10, moves with the arrows and returns to the part with Esc', async () => {
    const user = open();
    await user.click(heading());

    await user.keyboard('{Alt>}{F10}{/Alt}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar' }));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Animar' }));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mover: Título' }));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Tirar da página: Título' }),
    );
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Editar' }));
    await user.keyboard('{End}{Home}{Escape}');
    expect(document.activeElement).toBe(heading());
    expect(screen.getByRole('toolbar', { name: 'Ações de Título' })).toBeTruthy();
  });
});

describe('selection rules', () => {
  const lastButton = () => found(document.querySelector<HTMLElement>('[data-field="button"]'));

  it('selects the section when a part of another section takes the focus', async () => {
    const user = open();
    await user.click(heading());

    act(() => {
      found(document.querySelector<HTMLElement>('[data-field="button"] a')).focus();
    });

    expect(rowPressed(0)).toBe('false');
    expect(rowPressed(5)).toBe('true');
    expect(screen.getByRole('toolbar', { name: 'Ações de Texto do botão' })).toBeTruthy();
  });

  it('treats the buttons of a row as one part', async () => {
    const user = open();

    await user.click(found(document.querySelector('[data-field="cta"] a')));

    expect(document.querySelector('[data-field="cta"]')?.getAttribute('data-picked')).toBe('true');
    expect(document.querySelector('[data-field="cta2"]')).toBeNull();
  });

  it('selects an unselected part on the first Delete and removes it on the second', async () => {
    const user = open();
    await user.click(heading());
    const subtitle = () => found(document.querySelector('#hero000001 [data-field="subtitle"]'));

    fireEvent.keyDown(subtitle(), { key: 'Delete' });
    expect(subtitle().getAttribute('data-picked')).toBe('true');
    fireEvent.keyDown(subtitle(), { key: 'Delete' });

    expect(document.querySelector('#hero000001 [data-field="subtitle"]')).toBeNull();
  });

  it('selects first on Delete when the part is not selected, in any section', () => {
    open();

    fireEvent.keyDown(lastButton(), { key: 'Delete' });

    expect(rowPressed(5)).toBe('true');
    expect(document.querySelector('[data-field="button"]')).toBeTruthy();
  });
});

describe('composition and position', () => {
  it('ignores Enter and Esc while an IME composes', async () => {
    const user = open();
    await user.dblClick(heading());
    const box = textbox('Editar Título');

    for (const key of ['Enter', 'Escape']) {
      const event = createEvent.keyDown(box, { key });
      Object.defineProperty(event, 'isComposing', { value: true });
      fireEvent(box, event);
    }
    fireEvent.keyDown(box, { key: 'Process' });
    fireEvent.compositionStart(box);
    fireEvent.keyDown(box, { key: 'Escape' });

    expect(textbox('Editar Título')).toBe(box);
    fireEvent.compositionEnd(box);
    await pause();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
  });

  it('ignores the Enter that arrives right after the composition ends, then accepts the next one', async () => {
    const user = open();
    await user.dblClick(heading());
    const box = textbox('Editar Título');

    fireEvent.compositionStart(box);
    fireEvent.compositionEnd(box);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(textbox('Editar Título')).toBe(box);
    await pause();
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('textbox', { name: 'Editar Título' })).toBeNull();
  });

  it('keeps the text typed through a composition', async () => {
    const user = open();
    await user.dblClick(heading());
    const box = textbox('Editar Título');

    fireEvent.compositionStart(box);
    fireEvent.change(box, { target: { value: `${title}か` } });
    fireEvent.compositionEnd(box);
    await pause();
    await user.keyboard('{Enter}');

    expect(heading().textContent).toBe(`${title}か`);
  });

  it('moves the bar with the section', async () => {
    const rect = (top: number, left: number, width: number, height: number) =>
      ({
        top,
        left,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
      }) as DOMRect;
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function boxOf(this: Element) {
        if (this.getAttribute('data-testid') === 'frame')
          return rect(0, 0, DEVICE_WIDTHS.desktop, 4000);
        if (!this.hasAttribute('data-field')) return rect(0, 0, 0, 0);
        const sections = Array.from(
          this.closest('.mb-site')?.querySelectorAll(':scope > section') ?? [],
        );
        return rect(200 * sections.indexOf(this.closest('section') as Element) + 10, 100, 300, 40);
      });
    try {
      const user = open();
      await user.click(heading());
      const top = () => screen.getByRole('toolbar', { name: 'Ações de Título' }).style.top;
      expect(top()).toBe('10px');

      await user.keyboard('{Alt>}{ArrowDown}{/Alt}');

      await waitFor(() => {
        expect(top()).toBe('210px');
      });
    } finally {
      spy.mockRestore();
    }
  });
});

describe('sections off screen', () => {
  const skip = (target: Element, skipped: boolean) => {
    const event = new Event('contentvisibilityautostatechange');
    Object.assign(event, { skipped });
    act(() => {
      target.dispatchEvent(event);
    });
  };

  it('marks a section the browser skips and clears the mark when it is drawn again', () => {
    open();
    const last = found(
      screen.getByTestId('frame').querySelector('section.mb-section:last-of-type'),
    );

    skip(last, true);
    expect(last.hasAttribute('data-skipped')).toBe(true);

    skip(last, false);
    expect(last.hasAttribute('data-skipped')).toBe(false);
  });
});
