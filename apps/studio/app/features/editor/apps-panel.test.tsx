import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { open } from './render-editor.tsx';

afterEach(cleanup);

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });

async function openPlans() {
  const user = open();
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir' }));
  return user;
}

describe('Apps tab', () => {
  it('lists the plans app as off, then shows its steps in the detail page', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Apps' }));

    expect(screen.getByText('Planos e assinaturas')).toBeTruthy();
    expect(screen.getByText('Desligado')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    const steps = within(screen.getByRole('list', { name: 'Passos' }));

    expect(steps.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByText(/Em breve/)).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Conectar conta Asaas' })).toBeNull();
  });

  it('turns the app on over the page pricing section and back off', async () => {
    const user = await openPlans();
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/Usa a seção/)).toBeTruthy();

    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });

  it('links to the Asaas page only while the app is on', async () => {
    const user = await openPlans();
    await user.click(switchOf());

    const link = screen.getByRole<HTMLAnchorElement>('link', { name: 'Conectar conta Asaas' });
    expect(link.getAttribute('href')).toBe('/editar/site-1/asaas');

    await user.click(switchOf());

    expect(screen.queryByRole('link', { name: 'Conectar conta Asaas' })).toBeNull();
  });

  it('undoes turning the app on', async () => {
    const user = await openPlans();
    await user.click(switchOf());
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });

  it('goes back to the list and shows the state', async () => {
    const user = await openPlans();
    await user.click(switchOf());
    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Ligado')).toBeTruthy();
  });

  it('speaks the editor language', async () => {
    const user = open({ locale: 'en' });
    await user.click(screen.getByRole('tab', { name: 'Apps' }));

    expect(screen.getByText('Plans and subscriptions')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();
  });
});
