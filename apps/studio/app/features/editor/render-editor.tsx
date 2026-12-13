import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { defaultSite } from '../../sites/default-site.ts';
import { Editor } from './index.ts';

export const site = defaultSite('Loja', 'pt-BR');

export function open() {
  render(
    <Editor
      locale="pt-BR"
      name="Loja"
      site={site}
      rev={1}
      send={() => Promise.resolve({ type: 'saved', rev: 2 })}
    />,
  );
  return userEvent.setup();
}
