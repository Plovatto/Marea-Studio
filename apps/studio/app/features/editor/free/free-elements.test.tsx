import { createTranslator, studio, translateError } from '@marea/i18n';
import { LIMITS, type Site } from '@marea/schema';
import { cleanup, createEvent, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { FREE_DRAG_TYPE } from './free-catalog.tsx';
import { addFree, newFree, type Free } from './free-ops.ts';
import { MAX_SOURCE_BYTES, type UploadImage } from '../shared/index.ts';
import { found, mockRects, open, rect, site } from '../render-editor.tsx';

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

function dropOn(dataTransfer: object, clientY = 300) {
  const section = found(document.querySelector<HTMLElement>(`section[id="${CTA}"]`));
  fireEvent.dragOver(section, { dataTransfer });
  expect(screen.getByText('Solte aqui')).toBeTruthy();
  const drop = createEvent.drop(section, { dataTransfer });
  Object.assign(drop, { clientX: 600, clientY });
  fireEvent(section, drop);
}

const kindDrag = (kind: string) => ({
  types: [FREE_DRAG_TYPE],
  files: [],
  getData: () => kind,
  dropEffect: 'none',
});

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

    dropOn(kindDrag('estrela'));

    expect(screen.queryByText('Solte aqui')).toBeNull();
    expect(slot(first(CTA))).toEqual({ x: '42%', y: '270px', w: '64px' });
  });

  it('keeps a kind dropped near the bottom inside the section, in one undo step', () => {
    open();

    dropOn(kindDrag('forma'), 590);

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
    expect(names).toEqual(['Editar', 'Estilo', 'Animar', 'Duplicar', 'Apagar: Texto solto']);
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

  it('keeps dragging when another node loses the pointer capture, and ends when its own is lost', async () => {
    await openWith(start);
    const element = first();
    const bystander = found(element.closest('section'));

    fireEvent.pointerDown(element, { button: 0, pointerId: 3, clientX: 700, clientY: 100 });
    fireEvent.pointerMove(element, { pointerId: 3, clientX: 800, clientY: 150 });
    fireEvent.lostPointerCapture(bystander, { pointerId: 3 });
    fireEvent.pointerMove(element, { pointerId: 3, clientX: 820, clientY: 150 });
    expect(slot(first()).x).not.toBe('58%');
    fireEvent.lostPointerCapture(element, { pointerId: 3 });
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

describe('starting a drag on a scrolled canvas', () => {
  const start = withFree(site, HERO, 'texto');
  const wide = window.innerWidth;

  beforeEach(() => {
    Object.assign(window, { innerWidth: 390 });
  });

  afterEach(() => {
    Object.assign(window, { innerWidth: wide });
  });

  const scrollable = () => {
    const canvas = found(document.querySelector<HTMLElement>('[data-testid="canvas"]'));
    let top = 0;
    Object.defineProperty(canvas, 'scrollTop', {
      get: () => top,
      set: (value: number) => {
        top = value;
      },
      configurable: true,
    });
    return canvas;
  };

  async function scrollThenMove(scrolled: number) {
    await openWith(start);
    const element = first();
    const canvas = scrollable();

    fireEvent.pointerDown(element, { button: 0, pointerId: 3, clientX: 700, clientY: 100 });
    canvas.scrollTop = scrolled;
    fireEvent.pointerMove(element, { pointerId: 3, clientX: 700, clientY: 100 });
    fireEvent.pointerUp(element, { pointerId: 3 });
  }

  it('counts the scroll since pointer down toward the drag threshold', async () => {
    await scrollThenMove(40);

    expect(slot(first()).y).not.toBe('70px');
    expect(undoButton()).toHaveProperty('disabled', false);
  });

  it('does not start a drag when the scroll stays under the threshold', async () => {
    await scrollThenMove(2);

    expect(slot(first())).toMatchObject({ x: '58%', y: '70px' });
    expect(undoButton()).toHaveProperty('disabled', true);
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

const layerOf = (element: HTMLElement) => found(element.parentElement).style.zIndex;
const toolbarButton = (name: string) =>
  within(screen.getByRole('toolbar')).getByRole('button', { name });

describe('free element layers', () => {
  const three = withFree(withFree(withFree(site, HERO, 'forma'), HERO, 'forma'), HERO, 'forma');

  it('brings the chosen element to the front and sends it to the back, one undo step each', async () => {
    const user = await openWith(three);
    expect(layerOf(first())).toBe('100');

    await user.click(panel().getByRole('button', { name: 'Para a frente' }));
    expect(layerOf(first())).toBe('200');
    expect(announced()).toBe('Na frente de tudo: Forma.');
    await user.click(panel().getByRole('button', { name: 'Para a frente' }));
    expect(announced()).toBe('Já está na frente de tudo: Forma.');
    await user.click(panel().getByRole('button', { name: 'Para trás' }));
    expect(layerOf(first())).toBe('0');
    expect(announced()).toBe('Atrás de tudo: Forma.');

    fireEvent.click(undoButton());
    expect(layerOf(first())).toBe('200');
    fireEvent.click(undoButton());
    expect(layerOf(first())).toBe('100');
  });

  it('changes layers with Ctrl+] and Ctrl+[ on the chosen element only', async () => {
    await openWith(three);

    fireEvent.keyDown(found(elements()[1]), { key: ']', ctrlKey: true });
    expect(layerOf(found(elements()[1]))).toBe('101');
    fireEvent.keyDown(first(), { key: ']', ctrlKey: true });
    expect(layerOf(first())).toBe('200');
    fireEvent.keyDown(first(), { key: '[', metaKey: true });
    expect(layerOf(first())).toBe('0');
    expect(announced()).toBe('Atrás de tudo: Forma.');
  });

  it('renumbers the section in paint order before passing layer 99, undone in one step', async () => {
    const top = { z: LIMITS.freeLayer };
    const start = withFree(
      withFree(withFree(site, HERO, 'forma', top), HERO, 'forma', { z: 50 }),
      HERO,
      'forma',
      top,
    );
    const user = open({ site: start });
    await user.click(found(elements()[1]));

    await user.click(panel().getByRole('button', { name: 'Para a frente' }));
    expect(elements().map(layerOf)).toEqual(['0', '201', '102']);
    fireEvent.click(undoButton());
    expect(elements().map(layerOf)).toEqual(['9900', '5001', '9902']);
  });
});

describe('rotating a free element', () => {
  const degrees = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'unit', unit: 'degree' }).format(value);
  const turned = () => first().style.getPropertyValue('--mb-free-rot');

  it('turns with the slider within 45 degrees, one undo step per drag, announced on release', async () => {
    await openWith(withFree(site, HERO, 'texto'));
    const slider = panel().getByRole<HTMLInputElement>('slider', { name: 'Girar' });
    expect([slider.min, slider.max, slider.step]).toEqual(['-45', '45', '1']);

    fireEvent.change(slider, { target: { value: '20' } });
    fireEvent.change(slider, { target: { value: '30' } });
    fireEvent.pointerUp(slider);

    expect(turned()).toBe('30deg');
    expect(slider.getAttribute('aria-valuetext')).toBe(degrees(30));
    expect(announced()).toBe(`Girado: ${degrees(30)}`);
    fireEvent.click(undoButton());
    expect(turned()).toBe('');
  });

  it('writes nothing for an unchanged angle and announces arrow keys on the slider', async () => {
    await openWith(withFree(site, HERO, 'texto'));

    commit('Graus', '0');
    expect(undoButton()).toHaveProperty('disabled', true);
    const slider = panel().getByRole('slider', { name: 'Girar' });
    fireEvent.change(slider, { target: { value: '1' } });
    fireEvent.keyUp(slider, { key: 'ArrowRight' });
    expect(announced()).toBe(`Girado: ${degrees(1)}`);
  });

  it('takes a typed angle on Enter, clamped to 45 degrees, and ignores decimals', async () => {
    await openWith(withFree(site, HERO, 'texto'));

    commit('Graus', '60');
    expect(turned()).toBe('45deg');
    expect(announced()).toBe(`Girado: ${degrees(45)}`);
    commit('Graus', '-50');
    expect(turned()).toBe('-45deg');
    commit('Graus', '12.5');
    expect(turned()).toBe('-45deg');
    expect(field('Graus').value).toBe('-45');
  });
});

describe('animating a free element', () => {
  const tab = (name: string) => panel().getByRole('tab', { name });
  const radio = (name: string) => panel().getByRole<HTMLInputElement>('radio', { name });
  const run = () => first().style.getPropertyValue('--mb-run');

  it('opens the Animation tab from Animar with the element as its only part', async () => {
    const user = await openWith(withFree(site, HERO, 'texto'));

    await user.click(toolbarButton('Animar'));

    expect(tab('Animação').getAttribute('aria-selected')).toBe('true');
    expect(tab('Elemento').getAttribute('tabindex')).toBe('-1');
    expect(radio('Texto solto').checked).toBe(true);
    expect(radio('Aproximar').checked).toBe(true);
    expect(panel().queryByRole('group', { name: 'Quando o mouse passa por cima' })).toBeNull();
    expect(panel().queryByRole('button', { name: 'Usar em todas as seções' })).toBeNull();
    expect(
      panel().getByText('Quem pediu menos movimento no aparelho vê a página sem animações.'),
    ).toBeTruthy();

    await user.click(radio('Da esquerda'));
    expect(
      panel().getByText('Valem para a seção inteira, não só para este elemento.'),
    ).toBeTruthy();
    expect(run()).toContain('mb-in-esq 700ms');
  });

  it('offers the mockup hovers to an image', async () => {
    const user = await openWith(withFree(site, HERO, 'imagem'));
    await user.click(tab('Animação'));
    const hovers = within(panel().getByRole('group', { name: 'Quando o mouse passa por cima' }));

    expect(hovers.queryByRole('button', { name: 'Levantar' })).toBeNull();
    await user.click(hovers.getByRole('button', { name: 'Crescer' }));
    expect(first().getAttribute('data-hover')).toBe('crescer');
  });

  it('drags a duration in one undo step and goes back to the Element tab with Estilo', async () => {
    const user = await openWith(withFree(site, HERO, 'selo'));
    await user.click(toolbarButton('Animar'));
    await user.click(panel().getByRole('button', { name: 'Mais opções' }));
    const duration = panel().getByRole('slider', { name: 'Duração' });

    fireEvent.change(duration, { target: { value: '1000' } });
    fireEvent.change(duration, { target: { value: '1500' } });
    fireEvent.pointerUp(duration);
    expect(run()).toContain('1500ms');
    fireEvent.click(undoButton());
    expect(run()).toContain('700ms');

    await user.click(toolbarButton('Estilo'));
    expect(tab('Elemento').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Elemento'));
  });

  it('starts on the Element tab when another element is chosen', async () => {
    const user = await openWith(withFree(withFree(site, HERO, 'texto'), HERO, 'selo'));
    await user.click(toolbarButton('Animar'));

    await user.click(found(elements()[1]));

    expect(tab('Elemento').getAttribute('aria-selected')).toBe('true');
  });
});

const PNG_BYTES = [
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1,
  0, 0, 0, 1,
];

describe('dropping photo files on a section', () => {
  const png = (name = 'foto.png') =>
    new File([new Uint8Array(PNG_BYTES)], name, { type: 'image/png' });
  const keyOf = (index: number) =>
    `sites/site-1/img/abcdefghij${String(index).padStart(2, '0')}.webp`;

  let count = 0;

  function uploader() {
    return vi.fn<UploadImage>(() => {
      count += 1;
      return Promise.resolve({ type: 'uploaded', key: keyOf(count) });
    });
  }

  beforeEach(() => {
    count = 0;
  });

  const dropFiles = (files: readonly File[]) => {
    dropOn({ types: ['Files'], files, getData: () => '', dropEffect: 'none' });
  };

  async function dropUntil(files: readonly File[], count: number) {
    dropFiles(files);
    await vi.waitFor(() => {
      expect(elements(CTA)).toHaveLength(count);
    });
  }

  it('tells about photo drops in the Add tab', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Adicionar' }));

    expect(
      screen.getByText(
        'Dica: você também pode arrastar uma foto do seu computador direto para a página.',
      ),
    ).toBeTruthy();
  });

  it('places a dropped photo where it lands, chosen, undone in one step', async () => {
    const upload = uploader();
    open({ upload });

    dropFiles([png()]);
    await vi.waitFor(() => {
      expect(elements(CTA)).toHaveLength(1);
    });

    expect(upload).toHaveBeenCalledWith(expect.any(File), 'free');
    expect(first(CTA).querySelector('img')?.getAttribute('src')).toContain('abcdefghij01.webp');
    expect(slot(first(CTA))).toMatchObject({ x: '42%', y: '270px' });
    expect(first(CTA).getAttribute('data-free-picked')).toBe('true');
    expect(announced()).toBe('Imagem colocada! Arraste para ajustar.');
    fireEvent.click(undoButton());
    expect(elements(CTA)).toHaveLength(0);
  });

  it('refuses a file whose bytes are not PNG, JPEG or WebP without sending it', async () => {
    const upload = uploader();
    open({ upload });

    dropFiles([new File(['%PDF-1.7'], 'foto.png', { type: 'image/png' })]);

    await vi.waitFor(() => {
      expect(announced()).toBe(translateError('pt-BR', 'image.invalid'));
    });
    expect(upload).not.toHaveBeenCalled();
    expect(elements(CTA)).toHaveLength(0);
  });

  it('refuses a file over the source size limit without sending it', async () => {
    const upload = uploader();
    open({ upload });
    const huge = png();
    Object.defineProperty(huge, 'size', { value: MAX_SOURCE_BYTES + 1 });

    dropFiles([huge]);

    await vi.waitFor(() => {
      expect(announced()).toBe(translateError('pt-BR', 'image.too_large'));
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it.each([
    [
      { type: 'refused', error: 'image.limit_reached' } as const,
      translateError('pt-BR', 'image.limit_reached'),
    ],
    [{ type: 'signedOut' } as const, createTranslator(studio)('pt-BR', 'signedOutNotice')],
  ])('stops the batch at %o and says how many were placed', async (failure, reason) => {
    const upload = vi
      .fn<UploadImage>()
      .mockResolvedValueOnce({ type: 'uploaded', key: keyOf(1) })
      .mockResolvedValueOnce(failure);
    open({ upload });

    await dropUntil([png('a.png'), png('b.png'), png('c.png')], 1);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(announced()).toBe(`Imagens colocadas: 1 de 3. ${reason}`);
  });

  it('places several photos in one undo step, capped by the room in the section', async () => {
    const upload = uploader();
    open({ site: crowded(LIMITS.freePerSection - 2), upload });

    await dropUntil([png('a.png'), png('b.png'), png('c.png')], LIMITS.freePerSection);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(announced()).toBe(
      'Imagens colocadas: 2 de 3. Esta seção já tem 12 elementos soltos, o máximo.',
    );
    fireEvent.click(undoButton());
    expect(elements(CTA)).toHaveLength(LIMITS.freePerSection - 2);
  });

  it('counts several photos that all fit', async () => {
    open({ upload: uploader() });

    await dropUntil([png('a.png'), png('b.png')], 2);

    expect(announced()).toBe('Imagens colocadas: 2. Arraste para ajustar.');
  });

  it('refuses before sending anything when the section is full', async () => {
    const upload = uploader();
    open({ site: filled(site, [CTA]), upload });

    dropFiles([png()]);

    await vi.waitFor(() => {
      expect(announced()).toBe('Esta seção já tem 12 elementos soltos, o máximo.');
    });
    expect(upload).not.toHaveBeenCalled();
  });
  function gatedUploader() {
    const opened: { release?: () => void } = {};
    const gate = new Promise<void>((resolve) => {
      opened.release = resolve;
    });
    const upload = vi.fn<UploadImage>(async () => {
      await gate;
      count += 1;
      return { type: 'uploaded', key: keyOf(count) };
    });
    return {
      upload,
      release: () => {
        opened.release?.();
      },
    };
  }

  const crowded = (taken: number) => {
    let start = site;
    for (let index = 0; index < taken; index += 1) start = withFree(start, CTA, 'forma');
    return start;
  };

  const pdf = () => new File(['%PDF-1.7'], 'nota.png', { type: 'image/png' });

  it('counts only valid files against the room left in the section', async () => {
    const upload = uploader();
    open({ site: crowded(LIMITS.freePerSection - 2), upload });

    await dropUntil([pdf(), png('a.png'), png('b.png')], LIMITS.freePerSection);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(announced()).toBe(
      `Imagens colocadas: 2 de 3. ${translateError('pt-BR', 'image.invalid')}`,
    );
  });

  it('reports the failure that stopped the batch rather than a skipped file', async () => {
    const upload = vi
      .fn<UploadImage>()
      .mockResolvedValueOnce({ type: 'refused', error: 'image.daily_limit' });
    open({ upload });

    dropFiles([pdf(), png()]);

    await vi.waitFor(() => {
      expect(announced()).toBe(translateError('pt-BR', 'image.daily_limit'));
    });
    expect(elements(CTA)).toHaveLength(0);
  });

  it('places only what still fits when the section fills up during the upload', async () => {
    const { upload, release } = gatedUploader();
    open({ site: crowded(LIMITS.freePerSection - 2), upload });

    dropFiles([png('a.png'), png('b.png')]);
    await vi.waitFor(() => {
      expect(upload).toHaveBeenCalled();
    });
    dropOn(kindDrag('texto'));
    expect(elements(CTA)).toHaveLength(LIMITS.freePerSection - 1);
    release();
    await vi.waitFor(() => {
      expect(elements(CTA)).toHaveLength(LIMITS.freePerSection);
    });

    expect(upload).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[data-free-picked="true"] img')).toBeTruthy();
    expect(announced()).toBe(
      'Imagens colocadas: 1 de 2. Esta seção já tem 12 elementos soltos, o máximo.',
    );
  });

  it('places nothing and keeps the selection when the section is removed during the upload', async () => {
    const { upload, release } = gatedUploader();
    const user = open({ upload });
    const name = site.sections.find((section) => section.id === CTA)?.name ?? '';

    dropFiles([png()]);
    await vi.waitFor(() => {
      expect(upload).toHaveBeenCalled();
    });
    const row = within(found(screen.getByRole('button', { name }).closest('li')));
    await user.click(row.getByRole('button', { name: 'Remover' }));
    release();

    await vi.waitFor(() => {
      expect(announced()).toBe('A seção foi apagada durante o envio; nenhuma imagem foi colocada.');
    });
    expect(document.querySelector(`section[id="${CTA}"]`)).toBeNull();
    expect(document.querySelector('[data-free-picked]')).toBeNull();
    expect(document.querySelector('[data-selected]')).toBeNull();
  });

  it('refuses a file dropped outside every section without opening it', () => {
    const upload = uploader();
    open({ upload });
    const canvas = screen.getByTestId('canvas');
    const dataTransfer = {
      types: ['Files'],
      files: [png()],
      getData: () => '',
      dropEffect: 'copy',
    };

    expect(fireEvent.dragOver(canvas, { dataTransfer })).toBe(false);
    expect(dataTransfer.dropEffect).toBe('none');
    expect(screen.queryByText('Solte aqui')).toBeNull();
    fireEvent.drop(canvas, { dataTransfer });
    expect(upload).not.toHaveBeenCalled();
  });

  it('leaves a text or link dragged over the page alone', () => {
    open();
    const section = found(document.querySelector<HTMLElement>(`section[id="${CTA}"]`));
    const dataTransfer = {
      types: ['text/plain', 'text/uri-list'],
      files: [],
      getData: () => 'https://example.com',
      dropEffect: 'none',
    };

    expect(fireEvent.dragOver(section, { dataTransfer })).toBe(true);
    expect(screen.queryByText('Solte aqui')).toBeNull();
    fireEvent.drop(section, { dataTransfer });
    expect(elements(CTA)).toHaveLength(0);
  });
  function nearlyFull(left: number) {
    const bytes = (value: Site) => new TextEncoder().encode(JSON.stringify(value)).length;
    const target = LIMITS.siteBytes - left;
    const faq = sectionOf(site, 'faq0000001');
    if (faq.type !== 'faq') throw new Error('missing faq');
    const item = (index: number, length: number) => ({
      id: `long${String(index).padStart(6, '0')}`,
      question: 'P?',
      answer: 'a'.repeat(length),
    });
    const build = (count: number, last: number = LIMITS.answer) => {
      const parts = Array.from({ length: Math.ceil(count / LIMITS.questions) }, (_, part) => ({
        ...faq,
        id: `faqbig${String(part).padStart(4, '0')}`,
        items: Array.from(
          { length: Math.min(LIMITS.questions, count - part * LIMITS.questions) },
          (_, index) => {
            const at = part * LIMITS.questions + index;
            return item(at, at === count - 1 ? last : LIMITS.answer);
          },
        ),
      }));
      return { ...site, sections: [...site.sections, ...parts] };
    };
    const each = bytes(build(2)) - bytes(build(1));
    let count = Math.floor((target - bytes(build(1))) / each);
    while (bytes(build(count)) >= target) count -= 1;
    while (bytes(build(count + 1)) < target) count += 1;
    const short = build(count + 1, 1);
    return bytes(short) >= target ? build(count) : build(count + 1, 1 + target - bytes(short));
  }

  it('says the page is full, not the section, and keeps the selection when the size refuses the drop', async () => {
    const user = open({ site: nearlyFull(100), upload: uploader() });
    await user.click(found(document.querySelector<HTMLElement>(`section[id="${HERO}"]`)));

    dropFiles([png()]);

    await vi.waitFor(() => {
      expect(announced()).toBe(createTranslator(studio)('pt-BR', 'siteFull'));
    });
    expect(elements(CTA)).toHaveLength(0);
    expect(document.querySelector(`section[id="${HERO}"]`)?.hasAttribute('data-selected')).toBe(
      true,
    );
    expect(document.querySelector('[data-free-picked]')).toBeNull();
  });

  it('ignores a second photo drop while the first is still uploading', async () => {
    const { upload, release } = gatedUploader();
    open({ upload });

    dropFiles([png('a.png')]);
    await vi.waitFor(() => {
      expect(upload).toHaveBeenCalled();
    });
    dropFiles([png('b.png')]);
    release();
    await vi.waitFor(() => {
      expect(announced()).toBe('Imagem colocada! Arraste para ajustar.');
    });

    expect(upload).toHaveBeenCalledTimes(1);
    expect(elements(CTA)).toHaveLength(1);
  });
});
