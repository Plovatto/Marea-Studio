import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { defaultSite } from '../../sites/default-site.ts';
import type { EditorProps } from './editor.tsx';
import { Editor } from './index.ts';

export const site = defaultSite('Loja', 'pt-BR');

export function found<T extends Element>(element: T | null | undefined): T {
  if (!element) throw new Error('element not found');
  return element;
}

const defaults: EditorProps = {
  locale: 'pt-BR',
  name: 'Loja',
  site,
  rev: 1,
  send: () => Promise.resolve({ type: 'saved', rev: 2 }),
  address: 'loja.plovatto.dev',
  publication: 'never',
  publish: () => Promise.resolve({ type: 'published' }),
};

export function open(props: Partial<EditorProps> = {}) {
  render(<Editor {...defaults} {...props} />);
  return userEvent.setup();
}
