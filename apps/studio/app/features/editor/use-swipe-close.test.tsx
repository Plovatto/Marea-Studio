import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSwipeClose } from './use-swipe-close.ts';

function Handle({ onClose }: Readonly<{ onClose: () => void }>) {
  const swipe = useSwipeClose(onClose);
  return (
    <div data-testid="handle" {...swipe.handlers}>
      <button type="button">Inside</button>
    </div>
  );
}

describe('swipe to close', () => {
  afterEach(cleanup);

  it('captures the pointer on the handle but not on a button inside it', () => {
    const capture = vi.fn();
    render(<Handle onClose={vi.fn()} />);
    const handle = screen.getByTestId('handle');
    handle.setPointerCapture = capture;
    fireEvent.pointerDown(screen.getByRole('button'), { button: 0, pointerId: 1 });
    expect(capture).not.toHaveBeenCalled();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1 });
    expect(capture).toHaveBeenCalledWith(1);
  });

  it('closes only after a long enough drag down', () => {
    const onClose = vi.fn();
    render(<Handle onClose={onClose} />);
    const handle = screen.getByTestId('handle');
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 150 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 250 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
