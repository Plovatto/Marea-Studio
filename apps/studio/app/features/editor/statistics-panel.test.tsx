import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { open } from './render-editor.tsx';

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });

afterEach(cleanup);

async function openStatistics() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Estatísticas de visitas' }));
  return user;
}

describe('statistics app card and switch', () => {
  it('is listed as off with its own page and three steps, and shows no setting while off', async () => {
    const user = await openStatistics();

    expect(screen.getByRole('heading', { name: 'Estatísticas de visitas' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByText('Sobre a contagem')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Estatísticas de visitas')).toBeTruthy();
  });

  it('turns on with no setting, says what is and is not counted and links the numbers', async () => {
    const user = await openStatistics();

    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/Não usa cookie, não guarda nada no navegador/)).toBeTruthy();
    expect(screen.getByText(/até 2000 eventos por dia/)).toBeTruthy();
    expect(screen.getByText(/A prévia do editor não conta/)).toBeTruthy();
    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Ver os números no painel' });
    expect(link.getAttribute('href')).toMatch(/^\/admin\/[^/]+\/estatisticas$/);
  });

  it('turns off again and brings the app back with undo', async () => {
    const user = await openStatistics();
    await user.click(switchOf());
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
  });
});
