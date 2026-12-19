import { LIMITS, type Site } from '@marea/schema';
import { cleanup, createEvent, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FREE_DRAG_TYPE } from './free-catalog.tsx';
import { addFree, newFree, type Free } from './free-ops.ts';
import { found, mockRects, open, rect, site } from './render-editor.tsx';

const HERO = 'hero000001';
const CTA = 'cta0000001';
const LAYER = { width: 1200, height: 600 };
const BOX_HEIGHT = 100;
const SAFE = 6;

function drawn(slot: HTMLElement) {
  const { style } = slot;
  const safe = slot.hasAttribute('data-safe') ? SAFE : 0;
  const x = Number.parseFloat(style.getPropertyValue('--mb-free-x'));
  const y = Number.parseFloat(style.getPropertyValue('--mb-free-y'));
  const span = Math.min(
    Number.parseFloat(style.getPropertyValue('--mb-free-w')),
    LAYER.width - 2 * safe,
  );
  const left = Math.max(safe, Math.min((x / 100) * LAYER.width, LAYER.width - safe - span));
  const top = safe + Math.min(y, LAYER.height - 2 * safe - BOX_HEIGHT);
  return { safe, left, top, span };
}

function freeRect(element: HTMLElement) {
  const { left, top, span } = drawn(found(element.parentElement));
  return rect(left, top, span, BOX_HEIGHT);
}

function slotRect(slot: HTMLElement) {
  const { safe, left, span } = drawn(slot);
  return rect(left, safe, span, LAYER.height - 2 * safe);
}

function sectionOf(value: Site, id: string) {
  const section = value.sections.find((entry) => entry.id === id);
  if (!section) throw new Error('missing section');
  return section;
}

function withFree(value: Site, id: string, kind: Free['kind'], extra: Partial<Free> = {}) {
  const element = { ...newFree(kind, sectionOf(value, id), 'pt-BR'), ...extra } as Free;
  return addFree(value, id, element);
}

function filled(value: Site, ids: readonly string[]) {
  let next = value;
  for (const id of ids) {
    for (let index = 0; index < LIMITS.freePerSection; index += 1)
      next = withFree(next, id, 'forma');
  }
  return next;
}

const announced = () => document.querySelector('[aria-live="polite"]')?.textContent;
const undoButton = () => screen.getByRole('button', { name: 'Desfazer' });
const panel = () => within(found(document.querySelector<HTMLElement>('aside[data-inspector]')));
const elements = (sectionId = HERO) =>
  Array.from(document.querySelectorAll<HTMLElement>(`section[id="${sectionId}"] [data-free-id]`));
const first = (sectionId = HERO) => found(elements(sectionId)[0]);
const slot = (element: HTMLElement) => {
  const style = found(element.parentElement).style;
  return {
    x: style.getPropertyValue('--mb-free-x'),
    y: style.getPropertyValue('--mb-free-y'),
    w: style.getPropertyValue('--mb-free-w'),
  };
};
const field = (name: string) => panel().getByRole<HTMLInputElement>('spinbutton', { name });
const tile = (name: string) =>
  within(found(document.getElementById('left-panel'))).getByRole('button', { name });

async function openWith(start: Site, overrides: Parameters<typeof open>[0] = {}) {
  const user = open({ site: start, ...overrides });
  await user.click(first());
  return user;
}

function commit(name: string, text: string) {
  const input = field(name);
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

let errors: MockInstance;

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mockRects((element) => {
    if (element.matches('[data-testid="frame"]')) return rect(0, 0, LAYER.width, 4000);
    if (element.matches('section.mb-section, .mb-free-layer')) {
      return rect(0, 0, LAYER.width, LAYER.height);
    }
    if (element instanceof HTMLElement && element.matches('[data-free-id]'))
      return freeRect(element);
    if (element instanceof HTMLElement && element.matches('.mb-free-slot'))
      return slotRect(element);
    return rect(0, 0, 0, 0);
  });
});

afterEach(() => {
  cleanup();
  expect(errors).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('the free element catalog', () => {
  it('offers the six kinds of the mockup and places one with a click, undone in one step', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Adicionar' }));

    for (const name of ['Imagem', 'Texto', 'Botão', 'Selo', 'Forma', 'Brilho']) {
      expect(tile(name).getAttribute('title')).toBe(
        'Clique para colocar na seção escolhida, ou arraste até a página',
      );
    }
    await user.click(tile('Texto'));

    expect(first().textContent).toBe('Seu texto aqui');
    expect(first().getAttribute('data-free-picked')).toBe('true');
    expect(slot(first())).toEqual({ x: '58%', y: '70px', w: '320px' });
    expect(announced()).toBe('Pronto: Texto solto na página. Arraste para ajustar.');
    expect(panel().getByRole('heading', { name: 'Texto solto' })).toBeTruthy();
    expect(panel().getByText('Elemento solto')).toBeTruthy();
    fireEvent.click(undoButton());
    expect(elements()).toHaveLength(0);
  });

  it('refuses a 13th element in a section with a message', async () => {
    const user = open({ site: filled(site, [HERO]) });
    await user.click(screen.getByRole('tab', { name: 'Adicionar' }));
    await user.click(tile('Forma'));

    expect(elements()).toHaveLength(LIMITS.freePerSection);
    expect(announced()).toBe('Esta seção já tem 12 elementos soltos, o máximo.');
  });

  it('refuses a 61st element in the page with a message', async () => {
    const full = filled(site, ['benefits01', 'steps00001', 'pricing0001', 'faq0000001', CTA]);
    const user = open({ site: full });
    await user.click(screen.getByRole('tab', { name: 'Adicionar' }));
    await user.click(tile('Forma'));

    expect(elements()).toHaveLength(0);
    expect(announced()).toBe('A página já tem 60 elementos soltos, o máximo.');
  });

  it('places a kind dropped on a section where it lands', () => {
    open();
    const section = found(document.querySelector<HTMLElement>(`section[id="${CTA}"]`));
    const dataTransfer = {
      types: [FREE_DRAG_TYPE],
      getData: () => 'estrela',
      dropEffect: 'none',
    };

    fireEvent.dragOver(section, { dataTransfer });
    expect(screen.getByText('Solte aqui')).toBeTruthy();
    const drop = createEvent.drop(section, { dataTransfer });
    Object.assign(drop, { clientX: 600, clientY: 300 });
    fireEvent(section, drop);

    expect(screen.queryByText('Solte aqui')).toBeNull();
    expect(slot(first(CTA))).toEqual({ x: '42%', y: '270px', w: '64px' });
  });

  it('keeps a kind dropped near the bottom inside the section, in one undo step', () => {
    open();
    const section = found(document.querySelector<HTMLElement>(`section[id="${CTA}"]`));
    const dataTransfer = { types: [FREE_DRAG_TYPE], getData: () => 'forma', dropEffect: 'none' };
    const drop = createEvent.drop(section, { dataTransfer });
    Object.assign(drop, { clientX: 600, clientY: 590 });
    fireEvent(section, drop);

    expect(slot(first(CTA)).y).toBe(`${String(LAYER.height - BOX_HEIGHT)}px`);
    fireEvent.click(undoButton());
    expect(elements(CTA)).toHaveLength(0);
  });

  it('lets go of a chosen part when a kind is added', async () => {
    const user = open();
    const title = found(document.querySelector<HTMLElement>(`section[id="${HERO}"] .mb-title`));
    await user.click(title);
    expect(screen.getAllByRole('toolbar')).toHaveLength(1);

    await user.click(screen.getByRole('tab', { name: 'Adicionar' }));
    await user.click(tile('Selo'));

    expect(screen.getAllByRole('toolbar')).toHaveLength(1);
    expect(title.hasAttribute('data-picked')).toBe(false);
    expect(first().getAttribute('data-free-picked')).toBe('true');
  });
});

describe('choosing a free element', () => {
  const two = withFree(withFree(site, HERO, 'texto'), CTA, 'selo');

  it('selects with a click and keeps tab stops in the selected section only', async () => {
    const user = open({ site: two });
    expect(elements().some((element) => element.hasAttribute('tabindex'))).toBe(false);

    await user.click(first());

    expect(first().getAttribute('tabindex')).toBe('0');
    expect(first(CTA).hasAttribute('tabindex')).toBe(false);
    expect(first().getAttribute('aria-label')).toBe('Texto solto: Seu texto aqui');
    expect(announced()).toBe('Selecionado: Texto solto.');
    const names = within(screen.getByRole('toolbar'))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toEqual(['Editar', 'Estilo', 'Duplicar', 'Apagar: Texto solto']);
  });

  it('lets go with Esc and when a part of the section is chosen', async () => {
    const user = await openWith(two);

    fireEvent.keyDown(first(), { key: 'Escape' });
    expect(first().hasAttribute('data-free-picked')).toBe(false);
    await user.click(first());
    await user.click(found(document.querySelector<HTMLElement>(`section[id="${HERO}"] .mb-title`)));
    expect(first().hasAttribute('data-free-picked')).toBe(false);
  });

  it('forgets the element when the section is closed and chosen again', async () => {
    const user = await openWith(two);

    await user.click(panel().getByRole('button', { name: 'Desmarcar e fechar' }));
    await user.click(found(document.querySelector<HTMLElement>(`section[id="${HERO}"]`)));

    expect(document.querySelector('[data-free-picked]')).toBeNull();
  });

  it('starts typing with Space like Enter', async () => {
    await openWith(two);

    fireEvent.keyDown(first(), { key: ' ' });

    expect(screen.getByRole('textbox', { name: 'Editar Texto solto' })).toBeTruthy();
  });
});

describe('moving and sizing a free element', () => {
  const start = withFree(site, HERO, 'texto');

  it('follows the pointer and stores the place once on release', async () => {
    await openWith(start);
    const element = first();

    fireEvent.pointerDown(element, { button: 0, pointerId: 3, clientX: 700, clientY: 100 });
    fireEvent.pointerMove(element, { pointerId: 3, clientX: 800, clientY: 150 });
    fireEvent.pointerUp(element, { pointerId: 3 });
    fireEvent.click(element);

    expect(slot(first())).toMatchObject({ x: '66.3%', y: '120px' });
    expect(first().getAttribute('data-free-picked')).toBe('true');
    expect(announced()).toBe('Horizontal 796 px, vertical 120 px');
    fireEvent.click(undoButton());
    expect(slot(first())).toMatchObject({ x: '58%', y: '70px' });
  });

  it('never lets a drag leave the section and puts it back with Esc', async () => {
    await openWith(start);
    const element = first();

    fireEvent.pointerDown(element, { button: 0, pointerId: 3, clientX: 700, clientY: 100 });
    fireEvent.pointerMove(element, { pointerId: 3, clientX: 9000, clientY: 9000 });
    expect(slot(first())).toMatchObject({ x: '73.3%', y: '500px' });
    fireEvent.keyDown(element, { key: 'Escape' });
    expect(slot(first())).toMatchObject({ x: '58%', y: '70px' });
    expect(undoButton()).toHaveProperty('disabled', true);
  });

  it('resizes with the corner handle within the limits', async () => {
    await openWith(start);
    const handle = found(document.querySelector<HTMLElement>('[data-resize]'));
    expect(handle.getAttribute('title')).toBe('Arraste para mudar o tamanho');

    fireEvent.pointerDown(handle, { button: 0, pointerId: 4, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(handle, { pointerId: 4, clientX: 80, clientY: 0 });
    fireEvent.pointerUp(handle, { pointerId: 4 });
    expect(slot(first()).w).toBe('400px');
    expect(announced()).toBe('Largura 400 px');

    fireEvent.pointerDown(handle, { button: 0, pointerId: 4, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(handle, { pointerId: 4, clientX: -900, clientY: 0 });
    fireEvent.pointerUp(handle, { pointerId: 4 });
    expect(slot(first()).w).toBe(`${String(LIMITS.freeWidthMin)}px`);
  });

  it('nudges with the arrow keys, one undo step per held key, announced once', async () => {
    await openWith(start);

    fireEvent.keyDown(first(), { key: 'ArrowRight' });
    fireEvent.keyDown(first(), { key: 'ArrowRight', repeat: true });
    fireEvent.keyUp(first(), { key: 'ArrowRight' });
    expect(slot(first()).x).toBe('58.6%');
    expect(announced()).toBe('Horizontal 703 px, vertical 70 px');

    fireEvent.keyDown(first(), { key: 'ArrowDown', shiftKey: true });
    fireEvent.keyUp(first(), { key: 'ArrowDown' });
    expect(slot(first()).y).toBe('110px');

    fireEvent.click(undoButton());
    expect(slot(first())).toMatchObject({ x: '58.6%', y: '70px' });
    fireEvent.click(undoButton());
    expect(slot(first()).x).toBe('58%');
  });

  it('takes typed places and widths, clamped to the section and the limits', async () => {
    await openWith(start);

    commit('Vertical (px)', '5000');
    expect(slot(first()).y).toBe('500px');
    commit('Horizontal (px)', '2000');
    expect(slot(first()).x).toBe('73.3%');
    commit('Largura (px)', '10');
    expect(slot(first()).w).toBe('24px');
    commit('Largura (px)', '5000');
    expect(slot(first()).w).toBe('1200px');
    commit('Largura (px)', '12.5');
    expect(slot(first()).w).toBe('1200px');
    expect(field('Largura (px)').value).toBe('1200');
  });
});

describe('moving a button inside its safe inset', () => {
  const start = withFree(site, HERO, 'botao');

  it('moves exactly one step per arrow key', async () => {
    await openWith(start);

    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowRight']) {
      fireEvent.keyDown(first(), { key });
      fireEvent.keyUp(first(), { key });
      if (key === 'ArrowUp') expect(slot(first()).y).toBe('66px');
    }

    expect(slot(first())).toMatchObject({ x: '58.3%', y: '70px' });
    expect(announced()).toBe('Horizontal 700 px, vertical 70 px');
  });

  it('follows the pointer without drifting and stays inside the inset', async () => {
    await openWith(start);

    fireEvent.pointerDown(first(), { button: 0, pointerId: 3, clientX: 700, clientY: 100 });
    fireEvent.pointerMove(first(), { pointerId: 3, clientX: 800, clientY: 150 });
    fireEvent.pointerUp(first(), { pointerId: 3 });
    expect(slot(first())).toMatchObject({ x: '66.3%', y: '120px' });
    expect(announced()).toBe('Horizontal 796 px, vertical 120 px');

    fireEvent.pointerDown(first(), { button: 0, pointerId: 4, clientX: 700, clientY: 100 });
    fireEvent.pointerMove(first(), { pointerId: 4, clientX: 9000, clientY: 9000 });
    fireEvent.pointerUp(first(), { pointerId: 4 });
    expect(slot(first())).toMatchObject({
      x: '83.7%',
      y: `${String(LAYER.height - 2 * SAFE - BOX_HEIGHT)}px`,
    });
  });

  it('steps and takes typed places from the panel without drifting', async () => {
    const user = await openWith(start);
    expect(field('Horizontal (px)').value).toBe('696');

    await user.click(panel().getByRole('button', { name: 'Para cima' }));
    expect(slot(first()).y).toBe('66px');
    await user.click(panel().getByRole('button', { name: 'Para baixo' }));
    expect(slot(first()).y).toBe('70px');
    commit('Vertical (px)', '100');
    expect(slot(first()).y).toBe('100px');
    commit('Horizontal (px)', '0');
    expect(slot(first()).x).toBe('0.5%');
    expect(field('Horizontal (px)').value).toBe(String(SAFE));
  });
});

describe('duplicating and removing', () => {
  const start = withFree(site, HERO, 'texto');

  it('removes the element with Delete and announces it', async () => {
    await openWith(start);

    fireEvent.keyDown(first(), { key: 'Delete' });

    expect(elements()).toHaveLength(0);
    expect(announced()).toBe('Apagado: Texto solto.');
    expect(document.activeElement).not.toBe(document.body);
  });

  it('moves focus to the next element without choosing it, so a second Delete only chooses', async () => {
    await openWith(withFree(start, HERO, 'selo'));

    fireEvent.keyDown(first(), { key: 'Delete' });
    expect(document.activeElement).toBe(first());
    expect(first().hasAttribute('data-free-picked')).toBe(false);

    fireEvent.keyDown(first(), { key: 'Delete' });
    expect(elements()).toHaveLength(1);
    expect(first().getAttribute('data-free-picked')).toBe('true');
  });

  it('duplicates below the original and selects the copy', async () => {
    const user = await openWith(start);

    await user.click(panel().getByRole('button', { name: 'Duplicar' }));

    expect(elements()).toHaveLength(2);
    expect(slot(found(elements()[1]))).toMatchObject({ x: '62%', y: '94px' });
    expect(found(elements()[1]).getAttribute('data-free-picked')).toBe('true');
    expect(announced()).toBe('Elemento duplicado.');
  });

  it('refuses to duplicate past the limit of a section', async () => {
    const full = withFree(filled(site, [HERO]), CTA, 'texto');
    const user = open({ site: full });
    await user.click(first());

    await user.click(panel().getByRole('button', { name: 'Duplicar' }));

    expect(elements()).toHaveLength(LIMITS.freePerSection);
    expect(announced()).toBe('Esta seção já tem 12 elementos soltos, o máximo.');
  });
});

describe('the Element tab', () => {
  it('counts the characters of a text and refuses one over the limit', async () => {
    await openWith(withFree(site, HERO, 'texto'));
    const text = panel().getByRole('textbox', { name: 'Texto' });

    expect(panel().getByText('14 de 300 caracteres')).toBeTruthy();
    fireEvent.change(text, { target: { value: 'a'.repeat(LIMITS.freeText + 1) } });

    expect(panel().getByText('Use no máximo 300 caracteres.')).toBeTruthy();
    expect(first().textContent).toBe('Seu texto aqui');
    fireEvent.change(text, { target: { value: 'Feito à mão' } });
    expect(first().textContent).toBe('Feito à mão');
  });

  it('picks the automatic or a brand color', async () => {
    const user = await openWith(withFree(site, HERO, 'selo'));
    const brand = panel().getByRole('button', { name: 'Cor da marca' });

    await user.click(brand);
    expect(brand.getAttribute('aria-pressed')).toBe('true');
    await user.click(panel().getByRole('button', { name: 'Automática' }));
    expect(panel().getByRole('button', { name: 'Automática' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('offers transparency with a readability note for text, and none for buttons', async () => {
    await openWith(withFree(site, HERO, 'texto'));
    expect(panel().getByRole('group', { name: 'Transparência' })).toBeTruthy();
    expect(
      panel().getByText('Se o texto ficar difícil de ler, a página deixa ele mais forte.'),
    ).toBeTruthy();
    cleanup();

    const user = open({ site: withFree(site, HERO, 'botao') });
    await user.click(first());
    expect(panel().queryByRole('group', { name: 'Transparência' })).toBeNull();
    const target = panel().getByRole('button', { name: 'Perguntas' });
    await user.click(target);
    expect(target.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows an empty frame, then describes the uploaded image or marks it as decoration', async () => {
    const key = 'sites/site-1/img/abcdefghij12.webp';
    const user = await openWith(withFree(site, HERO, 'imagem'), {
      upload: () => Promise.resolve({ type: 'uploaded', key }),
    });
    expect(first().textContent).toBe('Sua imagem');

    await user.upload(
      panel().getByLabelText('Escolher imagem do computador'),
      new File(['x'], 'foto.png', { type: 'image/png' }),
    );
    const image = () => found(first().querySelector('img'));
    await vi.waitFor(() => {
      expect(first().querySelector('img')).toBeTruthy();
    });
    expect(image().getAttribute('src')).toContain('abcdefghij12.webp');
    const describe = panel().getByRole('textbox', {
      name: 'Descrição da imagem (ajuda no Google e em leitores de tela)',
    });
    const decorative = panel().getByRole('switch', { name: 'Só enfeite' });
    expect(decorative.getAttribute('aria-checked')).toBe('false');

    fireEvent.change(describe, { target: { value: 'Equipe no estúdio' } });
    expect(image().getAttribute('alt')).toBe('Equipe no estúdio');
    await user.click(decorative);
    expect(image().getAttribute('alt')).toBe('');
    expect(image().getAttribute('role')).toBe('presentation');
    expect(panel().queryByRole('textbox', { name: /Descrição da imagem/u })).toBeNull();
  });

  it('edits a text in place and cancels with Esc', async () => {
    const user = await openWith(withFree(site, HERO, 'texto'));

    await user.dblClick(first());
    const box = screen.getByRole('textbox', { name: 'Editar Texto solto' });
    fireEvent.change(box, { target: { value: 'Olá' } });
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(first().textContent).toBe('Seu texto aqui');

    await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Editar Texto solto' }), {
      target: { value: 'Olá' },
    });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Editar Texto solto' }), {
      key: 'Enter',
    });
    await vi.waitFor(() => {
      expect(first().textContent).toBe('Olá');
    });
  });
});
