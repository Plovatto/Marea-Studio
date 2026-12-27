import { enableSiteWide } from '@marea/apps-kit';
import { LIMITS } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { open, site } from './render-editor.tsx';

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });

afterEach(cleanup);

async function openStatistics(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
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

  it('turns on with no setting and says what is and is not counted', async () => {
    const user = await openStatistics();

    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/Não usa cookie, não guarda nada no navegador/)).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(
          `até ${new Intl.NumberFormat('pt-BR').format(LIMITS.statisticsPerSitePerDay)} eventos por dia`,
          'u',
        ),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/A prévia do editor não conta/)).toBeTruthy();
  });

  it('links the numbers only while the published page has the app on and nothing changed', async () => {
    const on = enableSiteWide(site, 'statistics', { label: 'a', message: 'b' });
    const name = { name: 'Ver os números no painel' };

    await openStatistics({ site: on, publication: 'published' });
    const link = screen.getByRole<HTMLAnchorElement>('link', name);
    expect(link.getAttribute('href')).toMatch(/^\/admin\/[^/]+\/estatisticas$/);
    cleanup();

    await openStatistics({ site: on, publication: 'changed' });
    expect(screen.queryByRole('link', name)).toBeNull();
    cleanup();

    await openStatistics({ site: on, publication: 'never' });
    expect(screen.queryByRole('link', name)).toBeNull();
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
