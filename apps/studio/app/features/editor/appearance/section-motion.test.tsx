import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCombo } from './animation.ts';
import { found, revealAll, site } from '../render-editor.tsx';

const sectionOf = (type: string) =>
  found(document.querySelector<HTMLElement>(`section[data-type="${type}"]`));

const publish = (value: Site = site) => render(renderSite(value, value.i18n.main));

const box = (element: HTMLElement) => {
  element.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 200,
    bottom: 100,
    width: 200,
    height: 100,
    toJSON: () => ({}),
  });
  return element;
};

const realObserver = globalThis.IntersectionObserver;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  globalThis.IntersectionObserver = realObserver;
});

describe('entrances on the published page', () => {
  it('wait until the section enters the screen', () => {
    publish();
    expect(sectionOf('hero').dataset.reveal).toBe('wait');

    act(revealAll);

    expect(sectionOf('hero').dataset.reveal).toBeUndefined();
  });

  it('never stay hidden when the observer does not answer', () => {
    vi.useFakeTimers();
    publish();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(sectionOf('hero').dataset.reveal).toBeUndefined();
  });

  it('start the fallback only once the tab is visible', () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    publish();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(sectionOf('hero').dataset.reveal).toBe('wait');

    visibility.mockReturnValue('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(1999);
    });
    expect(sectionOf('hero').dataset.reveal).toBe('wait');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(sectionOf('hero').dataset.reveal).toBeUndefined();
  });

  it('keep waiting while the observer reports the section off screen', () => {
    vi.useFakeTimers();
    globalThis.IntersectionObserver = class {
      constructor(private readonly report: (entries: { isIntersecting: boolean }[]) => void) {}

      observe() {
        this.report([{ isIntersecting: false }]);
      }

      disconnect() {
        return undefined;
      }
    } as unknown as typeof IntersectionObserver;
    publish();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(sectionOf('hero').dataset.reveal).toBe('wait');
  });

  it('show everything at once without an observer', () => {
    Reflect.deleteProperty(globalThis, 'IntersectionObserver');
    publish();

    expect(sectionOf('hero').dataset.reveal).toBeUndefined();
  });

  it('do not wait on a section that does not move', () => {
    publish(applyCombo(site, 'hero000001', 'nenhuma'));

    expect(sectionOf('hero').dataset.reveal).toBeUndefined();
  });
});

describe('hovers that follow the pointer', () => {
  it('tilt an item toward the pointer and let go when it leaves', () => {
    publish(applyCombo(site, 'benefits01', 'divertido'));
    const section = sectionOf('benefits');
    const card = box(found(section.querySelector<HTMLElement>('.mb-grid > *')));
    expect(section.style.getPropertyValue('--mb-an-itens')).toContain('mb-loop-flutuar');

    fireEvent.pointerMove(card, { clientX: 150, clientY: 25 });
    expect(card.style.getPropertyValue('--mb-follow')).toBe(
      'perspective(900px) rotateX(3.50deg) rotateY(4.00deg) scale(1.03)',
    );

    fireEvent.pointerMove(found(section.querySelector('.mb-title')), { clientX: 0, clientY: 0 });
    expect(card.style.getPropertyValue('--mb-follow')).toBe('');
  });

  it('pull a magnetic button toward the pointer', () => {
    publish(applyCombo(site, 'hero000001', 'divertido'));
    const button = box(found(sectionOf('hero').querySelector<HTMLElement>('.mb-button')));

    fireEvent.pointerMove(button, { clientX: 150, clientY: 25 });

    expect(button.style.getPropertyValue('--mb-follow')).toBe('translate(15.0px, -10.0px)');
  });

  it('do nothing without a follow hover', () => {
    publish();
    const card = box(found(sectionOf('benefits').querySelector<HTMLElement>('.mb-grid > *')));

    fireEvent.pointerMove(card, { clientX: 150, clientY: 25 });

    expect(card.style.getPropertyValue('--mb-follow')).toBe('');
  });
});
