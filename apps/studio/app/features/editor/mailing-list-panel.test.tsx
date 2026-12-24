import { enableApp } from '@marea/apps-kit';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSection } from '../../lib/sections.ts';
import { addSection } from './ops.ts';
import { expectTurnOnUndone, found, open, site } from './render-editor.tsx';

afterEach(cleanup);

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const list = () => document.querySelector<HTMLElement>('.mb-contact');
const newsletter = createSection('newsletter', 'newslettr01', 'pt-BR');
if (newsletter.type !== 'newsletter') throw new Error('fixture');
const withSection = addSection(site, newsletter, null);

async function openApp(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Lista de e-mails' }));
  return user;
}

describe('mailing list app card and switch', () => {
  it('is listed as off, with three steps and the note that Marea sends nothing to the list', async () => {
    const user = await openApp();

    expect(screen.getByRole('heading', { name: 'Lista de e-mails' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.getByRole('note').textContent).toMatch(/não envia e-mails para esta lista/u);

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Lista de e-mails')).toBeTruthy();
  });

  it('turns on, adds the newsletter section with the default consent text and a disabled preview', async () => {
    const user = await openApp();
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/precisa marcar o texto de consentimento/u)).toBeTruthy();
    expect(found(list()).querySelector('fieldset')?.disabled).toBe(true);
    expect(found(list()).querySelector('input[type="checkbox"]')).not.toBeNull();
    expect(found(list()).textContent).toContain(newsletter.content.consent);
    expect(found(list()).querySelector('.mb-contact-note')?.textContent).toMatch(/Prévia/u);
  });

  it('undoes turning the app on in one step, taking the new section away too', async () => {
    const user = await openApp();

    await expectTurnOnUndone(user, switchOf, list);
  });

  it('turns off and keeps the section, which then shows only its title', async () => {
    const user = await openApp({ site: enableApp(withSection, 'mailing_list', newsletter) });
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(list()).toBeNull();
    expect(screen.getAllByText('Receba as novidades').length).toBeGreaterThan(0);
  });
});
