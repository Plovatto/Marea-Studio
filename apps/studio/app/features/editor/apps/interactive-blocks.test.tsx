import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import { addSection } from '../shared/index.ts';
import { found, lightSystem, open, site } from '../render-editor.tsx';

const withBlocks = (['card_stack', 'carousel', 'card_fan'] as const).reduce(
  (current, type, index) =>
    addSection(
      current,
      createSection(type, `block${String(index).padStart(5, '0')}`, 'pt-BR'),
      null,
    ),
  site,
);

const CARD_STARTS = [0, 318, 636, 954, 1272];

const canvas = () => within(screen.getByTestId('canvas'));
const deck = () => canvas().getByRole('region', { name: 'O que dizem por aí' });
const track = () => canvas().getByRole('region', { name: 'Destaques' });
const fan = () => canvas().getByRole('group', { name: 'Leque de cartas' });
const said = () =>
  Array.from(document.querySelectorAll('.mb-live'), (live) => live.textContent).join('|');
const topCard = () => found(deck().querySelector<HTMLElement>('[data-depth="0"]'));
const topText = () => found(topCard().querySelector('.mb-deck-text')).textContent;
const press = (element: HTMLElement, key: string) => fireEvent.keyDown(element, { key });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 200)));

const scrollTo = vi.fn();

function mousePress() {
  const event = new MouseEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  return event;
}

function selectSection(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

function drag(card: HTMLElement, distance: number) {
  fireEvent.pointerDown(card, { button: 0, buttons: 1, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(card, { buttons: 1, clientX: distance, clientY: 0 });
  fireEvent.pointerUp(card, { clientX: distance, clientY: 0 });
}

function desktopTrack() {
  const element = track();
  Object.defineProperties(element, {
    scrollWidth: { configurable: true, value: 1580 },
    clientWidth: { configurable: true, value: 1120 },
    scrollLeft: { configurable: true, writable: true, value: 0 },
  });
  element.querySelectorAll('[data-slide]').forEach((slide, index) => {
    Object.defineProperty(slide, 'offsetLeft', {
      configurable: true,
      value: CARD_STARTS[index] ?? 0,
    });
  });
  return element;
}

beforeEach(() => {
  Object.assign(window, {
    matchMedia: (query: string) => ({ matches: query.includes('reduce'), media: query }),
  });
  scrollTo.mockImplementation(function move(this: HTMLElement, options: ScrollToOptions) {
    this.scrollLeft = options.left ?? 0;
    this.dispatchEvent(new Event('scroll'));
  });
  Object.assign(Element.prototype, { scrollTo });
});

afterEach(() => {
  cleanup();
  scrollTo.mockReset();
  Object.assign(window, { matchMedia: lightSystem });
});

describe('interactive blocks on the canvas', () => {
  it('sends the top card of the stack away with the arrow keys and announces the next one', async () => {
    const user = open({ site: withBlocks });
    selectSection('Pilha de cartões');
    expect(topText()).toBe('[Depoimento real de um cliente]');
    deck().focus();
    await user.keyboard('{ArrowRight}');
    expect(topText()).toBe('[Outro depoimento real]');
    expect(said()).toContain('Cartão 2 de 4');
    await user.keyboard('{ArrowLeft}');
    expect(topText()).toBe('[Mais um depoimento]');
    expect(document.activeElement).toBe(deck());
    expect(deck().querySelectorAll('[inert]')).toHaveLength(3);
  });

  it('sends the top card away after a long drag and keeps it after a short one', () => {
    open({ site: withBlocks });
    drag(topCard(), 60);
    expect(topText()).toBe('[Depoimento real de um cliente]');
    drag(topCard(), -140);
    expect(topText()).toBe('[Outro depoimento real]');
  });

  it('does not pick a part with the click that ends a drag', () => {
    open({ site: withBlocks });
    const card = topCard();
    const text = found(card.querySelector<HTMLElement>('.mb-deck-text'));
    drag(card, 60);
    fireEvent.click(text);
    expect(document.querySelector('[data-picked]')).toBeNull();
    expect(card.hasAttribute('data-dragged')).toBe(false);
    fireEvent.click(text);
    expect(document.querySelector('[data-picked]')).not.toBeNull();
  });

  it('drops the drag mark soon after a drag that no click follows, and on unmount', async () => {
    open({ site: withBlocks });
    const card = topCard();
    drag(card, 60);
    expect(card.hasAttribute('data-dragged')).toBe(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 350)));
    expect(card.hasAttribute('data-dragged')).toBe(false);
    drag(card, 60);
    expect(card.hasAttribute('data-dragged')).toBe(true);
    cleanup();
    expect(card.hasAttribute('data-dragged')).toBe(false);
  });

  it('walks the carousel card by card even where the track cannot scroll further', async () => {
    open({ site: withBlocks });
    const element = desktopTrack();
    const steps = [
      ['ArrowRight', 'Cartão 2 de 5', 318],
      ['ArrowRight', 'Cartão 3 de 5', 460],
      ['ArrowRight', 'Cartão 4 de 5', 460],
      ['ArrowRight', 'Cartão 5 de 5', 460],
      ['ArrowRight', 'Cartão 5 de 5', 460],
      ['Home', 'Cartão 1 de 5', 0],
      ['End', 'Cartão 5 de 5', 460],
      ['ArrowLeft', 'Cartão 4 de 5', 460],
      ['ArrowLeft', 'Cartão 3 de 5', 460],
      ['ArrowLeft', 'Cartão 2 de 5', 318],
    ] as const;
    for (const [key, announcement, left] of steps) {
      press(element, key);
      expect(said()).toContain(announcement);
      expect(element.scrollLeft).toBe(left);
    }
    await settle();
    press(element, 'Home');
    await settle();
    element.scrollLeft = 460;
    fireEvent.scroll(element);
    await settle();
    press(element, 'ArrowRight');
    expect(said()).toContain('Cartão 4 de 5');
  });

  it.each([
    ['a wheel turn', (element: HTMLElement) => fireEvent.wheel(element)],
    ['a touch', (element: HTMLElement) => fireEvent.touchStart(element)],
    ['a mouse drag', (element: HTMLElement) => fireEvent(element, mousePress())],
  ])('follows the real position when %s interrupts a keyboard scroll', async (_, interrupt) => {
    open({ site: withBlocks });
    const element = desktopTrack();
    scrollTo.mockImplementation(() => undefined);
    press(element, 'ArrowRight');
    interrupt(element);
    element.scrollLeft = 460;
    fireEvent.scroll(element);
    await settle();
    press(element, 'ArrowRight');
    expect(said()).toContain('Cartão 4 de 5');
  });

  it('lets go of a keyboard scroll that fires no scroll event', async () => {
    open({ site: withBlocks });
    const element = desktopTrack();
    scrollTo.mockImplementation(() => undefined);
    press(element, 'ArrowRight');
    await settle();
    fireEvent.scroll(element);
    await settle();
    press(element, 'ArrowRight');
    expect(said()).toContain('Cartão 2 de 5');
  });

  it('gives every carousel card a position and hides the decoration', () => {
    open({ site: withBlocks });
    const cards = within(track()).getAllByRole('group');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      '1 de 5',
      '2 de 5',
      '3 de 5',
      '4 de 5',
      '5 de 5',
    ]);
    expect(track().querySelectorAll('.mb-art[aria-hidden="true"]')).toHaveLength(5);
  });

  it('adds the block tab stops only to the selected section', () => {
    open({ site: withBlocks });
    for (const block of [deck, track, fan]) expect(block().hasAttribute('tabindex')).toBe(false);
    selectSection('Leque de cartas');
    expect(fan().tabIndex).toBe(0);
    expect(fan().querySelectorAll('.mb-card')).toHaveLength(4);
    expect(deck().hasAttribute('tabindex')).toBe(false);
  });
});
