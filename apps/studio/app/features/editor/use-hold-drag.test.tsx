import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useHoldDrag } from './use-hold-drag.ts';

class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;

  constructor(type: string, init: PointerEventInit) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? '';
    this.isPrimary = init.isPrimary ?? false;
  }
}

let drag: ReturnType<typeof useHoldDrag>;

function Page({ withHandle }: Readonly<{ withHandle: boolean }>) {
  const frame = useRef<HTMLDivElement>(null);
  drag = useHoldDrag(frame, true);
  return (
    <div ref={frame} data-testid="frame">
      {withHandle ? <span data-move-handle /> : null}
    </div>
  );
}

describe('hand a held finger to the move handle', () => {
  let frames: (() => void)[];

  const flush = () => {
    const run = frames;
    frames = [];
    run.forEach((callback) => {
      callback();
    });
  };

  beforeEach(() => {
    frames = [];
    vi.stubGlobal('PointerEvent', FakePointerEvent);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(() => {
        callback(0);
      });
      return frames.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('presses the handle with the live touch so the same touch keeps dragging', () => {
    const view = render(<Page withHandle />);
    const seen: unknown[] = [];
    view.container.querySelector('[data-move-handle]')?.addEventListener('pointerdown', (event) => {
      const pointer = event as PointerEvent;
      seen.push({
        id: pointer.pointerId,
        type: pointer.pointerType,
        primary: pointer.isPrimary,
        x: pointer.clientX,
        y: pointer.clientY,
        button: pointer.button,
      });
    });
    act(() => {
      drag.hand({ id: 7, x: 40, y: 90 });
      flush();
    });
    expect(seen).toEqual([{ id: 7, type: 'touch', primary: true, x: 40, y: 90, button: 0 }]);
  });
  it('waits for the handle to be drawn and gives up after a while', () => {
    render(<Page withHandle={false} />);
    act(() => {
      drag.hand({ id: 1, x: 0, y: 0 });
      for (let turn = 0; turn < 40; turn += 1) flush();
    });
    expect(frames).toHaveLength(0);
  });

  it('does not press the handle once the finger has lifted', () => {
    const view = render(<Page withHandle />);
    const down = vi.fn();
    view.container.querySelector('[data-move-handle]')?.addEventListener('pointerdown', down);
    act(() => {
      drag.hand({ id: 3, x: 0, y: 0 });
      window.dispatchEvent(new FakePointerEvent('pointerup', { pointerId: 3 }));
      flush();
    });
    expect(down).not.toHaveBeenCalled();
  });

  it('stops the page from scrolling while the held finger moves, and not after it lifts', () => {
    const view = render(<Page withHandle />);
    const frame = view.getByTestId('frame');
    const idle = new Event('touchmove', { bubbles: true, cancelable: true });
    frame.dispatchEvent(idle);
    expect(idle.defaultPrevented).toBe(false);
    act(() => {
      drag.hand({ id: 3, x: 0, y: 0 });
    });
    const held = new Event('touchmove', { bubbles: true, cancelable: true });
    frame.dispatchEvent(held);
    expect(held.defaultPrevented).toBe(true);
    act(() => {
      window.dispatchEvent(new FakePointerEvent('pointercancel', { pointerId: 3 }));
    });
    const after = new Event('touchmove', { bubbles: true, cancelable: true });
    frame.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it('keeps blocking the scroll when another finger lifts', () => {
    const view = render(<Page withHandle />);
    const frame = view.getByTestId('frame');
    act(() => {
      drag.hand({ id: 3, x: 0, y: 0 });
      window.dispatchEvent(new FakePointerEvent('pointerup', { pointerId: 9 }));
    });
    const held = new Event('touchmove', { bubbles: true, cancelable: true });
    frame.dispatchEvent(held);
    expect(held.defaultPrevented).toBe(true);
  });
});
