import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

let errors: ReturnType<typeof vi.spyOn>;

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
    expect(announced()).toBe('Selecionado: Título. Enter ou F2 para editar, Esc para soltar.');
  });

  it('never follows a button link, and selects its label instead', async () => {
    const user = open();

    await user.click(ctaButton());

    expect(window.location.hash).toBe('');
    expect(screen.getByRole('toolbar', { name: 'Ações de Texto do botão principal' })).toBeTruthy();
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
    await user.click(canvas().getAllByRole('heading', { level: 2 })[0] as HTMLElement);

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
    const user = open();
    await user.dblClick(heading());

    await user.type(textbox('Editar Título'), ' novo');
    await waitFor(() => {
      expect(heading().textContent).toBe(`${title} novo`);
    });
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
    const user = open();
    await user.dblClick(heading());
    await user.type(textbox('Editar Título'), ' novo');
    await waitFor(() => {
      expect(heading().textContent).toBe(`${title} novo`);
    });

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

  it('refuses an empty required field and keeps the previous text', async () => {
    const user = open();
    const card = () => canvas().getAllByRole('heading', { level: 3 })[0] as HTMLElement;
    const before = card().textContent;
    await user.dblClick(card());

    await user.clear(screen.getByRole('textbox', { name: 'Editar Título, item 1' }));

    expect(screen.getByRole('alert').textContent).toBe('Preencha este campo.');
    await user.keyboard('{Enter}');
    expect(card().textContent).toBe(before);
  });

  it('edits an item text and names the item', async () => {
    const user = open();
    const card = canvas().getAllByRole('heading', { level: 3 })[1] as HTMLElement;

    await user.dblClick(card);
    const box = screen.getByRole('textbox', { name: 'Editar Título, item 2' });
    await user.clear(box);
    await user.type(box, 'Segundo');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('tab', { name: 'Itens' }));

    expect(canvas().getAllByRole('heading', { level: 3 })[1]?.textContent).toBe('Segundo');
    expect(panel().getAllByLabelText('Título')[1]).toHaveProperty('value', 'Segundo');
  });

  it('edits one line of the plan features and keeps the others', async () => {
    const user = open();
    const lines = () => Array.from(document.querySelectorAll('[data-field="features"]'));
    const before = lines().map((line) => line.textContent);
    const first = found(lines()[0]) as HTMLElement;

    await user.dblClick(first);
    const box = screen.getByRole('textbox', { name: /Recursos \(um por linha\), item 1/ });
    await user.clear(box);
    await user.type(box, 'Linha nova');
    await user.keyboard('{Enter}');

    expect(lines().map((line) => line.textContent)).toEqual(['Linha nova', ...before.slice(1)]);
  });

  it('edits the label of a button without following it', async () => {
    const user = open();

    await user.dblClick(ctaButton());
    const box = screen.getByRole('textbox', { name: 'Editar Texto do botão principal' });
    await user.clear(box);
    await user.type(box, 'Vamos');
    await user.keyboard('{Enter}');

    expect(ctaButton().textContent).toContain('Vamos');
    expect(window.location.hash).toBe('');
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
    await user.click(screen.getByRole('button', { name: 'Mostrar: Título' }));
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

  it('offers no remove button for an item text', async () => {
    const user = open();

    await user.click(canvas().getAllByRole('heading', { level: 3 })[0] as HTMLElement);

    expect(screen.getByRole('toolbar', { name: 'Ações de Título, item 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Tirar da página/ })).toBeNull();
  });
});

describe('keyboard', () => {
  const selectHero = (user: ReturnType<typeof open>) =>
    user.click(within(found(rows()[0])).getAllByRole('button')[0] as HTMLElement);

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
