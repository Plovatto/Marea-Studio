import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from './render-editor.tsx';

afterEach(cleanup);

const header = () => found(document.querySelector('header'));

describe('editor chrome stays on one line', () => {
  it('never wraps the top bar and keeps the device switcher on one row', () => {
    open();

    for (const element of [header(), ...Array.from(header().children)]) {
      expect(element.className).not.toContain('flex-wrap');
    }
    const group = found(screen.getByRole('group', { name: 'Prévia do site' }).parentElement);
    expect(group.className).toContain('shrink-0');
    expect(group.className).toContain('flex-nowrap');
    expect(within(header()).getAllByRole('radio')).toHaveLength(3);
  });

  it('keeps the text, status and publish items on a single line', () => {
    open();

    expect(found(header().querySelector('[role="status"]')).className).toContain(
      'whitespace-nowrap',
    );
  });

  it('anchors screen-reader-only content inside the scrolling canvas and side panels', async () => {
    const user = open();
    await user.click(
      within(found(document.querySelector('aside')))
        .getAllByRole('listitem')[1]
        ?.querySelector('button') ?? document.body,
    );

    expect(found(screen.getByTestId('frame').parentElement).className).toContain('relative');
    expect(found(document.querySelector('[data-inspector]')).className).toContain('relative');
  });

  it('puts the floating contact button at the bottom edge of the preview, not above its padding', () => {
    open();
    const canvas = found(screen.getByTestId('frame').parentElement);

    expect(canvas.className).toContain('pb-[130px]');
    expect(canvas.className).toContain('[&_.mb-dock]:-bottom-[130px]');
  });
});
