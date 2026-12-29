import { screen, within } from '@testing-library/react';
import { found } from './render-editor.tsx';

export const switchOf = () =>
  screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });

export const rows = () => within(found(document.querySelector('aside'))).getAllByRole('listitem');

export const undo = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' });

export const radio = (name: string | RegExp) =>
  screen.getByRole<HTMLInputElement>('radio', { name });

export const panel = () => within(found(document.querySelectorAll('aside')[1]));
export const items = () => panel().getAllByRole('listitem');
export const item = (index: number) => within(found(items()[index]));
