import { LIMITS, siteSchema } from '@marea/schema';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open, site } from './render-editor.tsx';

afterEach(cleanup);

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const addressOf = () => screen.getByLabelText<HTMLInputElement>('Endereço');
const hoursOf = () => screen.getByLabelText<HTMLTextAreaElement>('Horário de atendimento');
const phoneOf = () => screen.getByLabelText<HTMLInputElement>('Telefone');
const directions = () => document.querySelector<HTMLAnchorElement>('.mb-place a.mb-button');
const phoneLink = () => document.querySelector<HTMLAnchorElement>('.mb-place-list a');
const card = () => document.querySelector('.mb-place');

async function openLocation(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Endereço e horário' }));
  return user;
}

async function turnOn(options: Parameters<typeof open>[0] = {}) {
  const user = await openLocation(options);
  await user.click(switchOf());
  return user;
}

describe('location app card and switch', () => {
  it('is listed as off with its own page and three steps', async () => {
    const user = await openLocation();

    expect(screen.getByRole('heading', { name: 'Endereço e horário' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByLabelText('Endereço')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Endereço e horário')).toBeTruthy();
  });

  it('turns on, adds the map section to the page and shows the empty state', async () => {
    await turnOn();

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Onde nos encontrar', { selector: 'h2' })).toBeTruthy();
    expect(addressOf().value).toBe('');
    expect(screen.getByText('Sem o endereço, o botão "Como chegar" não aparece.')).toBeTruthy();
    expect(
      screen.getByText('Sem endereço, horário nem telefone, a seção mostra só o título.'),
    ).toBeTruthy();
    expect(card()).toBeNull();
  });

  it('undoes turning the app on, which also takes the new section away', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByText('Onde nos encontrar', { selector: 'h2' })).toBeNull();
  });

  it('turns off and keeps the card out of the page', async () => {
    const user = await turnOn();
    fireEvent.change(addressOf(), { target: { value: 'Rua A, 1' } });
    expect(card()).not.toBeNull();

    await user.click(switchOf());

    expect(card()).toBeNull();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });

  it('tells a full page that there is no room, instead of a switch', async () => {
    const hero = site.sections[0];
    if (!hero) throw new Error('fixture');
    const button = { ...site.nav.button };
    delete button.targetSectionId;
    const full = siteSchema.parse({
      ...site,
      sections: Array.from({ length: LIMITS.sections }, (_, index) => ({
        ...hero,
        id: `herofill${String(index).padStart(3, '0')}`,
      })),
      nav: { ...site.nav, button, links: [] },
    });
    await openLocation({ site: full });

    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});

describe('location settings', () => {
  it('draws the address, the directions link and the phone in the page as they are typed', async () => {
    const user = await turnOn();
    fireEvent.change(addressOf(), { target: { value: 'Rua das Flores, 100' } });
    await user.type(phoneOf(), '(11) 91234-5678');

    expect(directions()?.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%20100',
    );
    expect(directions()?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(phoneLink()?.getAttribute('href')).toBe('tel:11912345678');
    expect(screen.queryByText('Sem o endereço, o botão "Como chegar" não aparece.')).toBeNull();
  });

  it('keeps the line breaks of the hours', async () => {
    await turnOn();
    fireEvent.change(hoursOf(), { target: { value: 'Seg a sex, 9h às 18h\nSáb, 9h às 13h' } });

    expect(document.querySelector('.mb-place-hours')?.textContent).toBe(
      'Seg a sex, 9h às 18h\nSáb, 9h às 13h',
    );
  });

  it('shows the error for a phone that cannot work and keeps the last good one', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '11912345678');
    await user.type(phoneOf(), 'x');

    expect(screen.getByText(/Telefone inválido/)).toBeTruthy();
    expect(phoneOf().getAttribute('aria-invalid')).toBe('true');
    expect(phoneLink()?.getAttribute('href')).toBe('tel:11912345678');

    await user.type(phoneOf(), '{Backspace}');

    expect(phoneOf().value).toBe('11912345678');
    expect(screen.queryByText(/Telefone inválido/)).toBeNull();
    expect(phoneLink()?.getAttribute('href')).toBe('tel:11912345678');
  });

  it('refuses an address over the limit and shows the error', async () => {
    await turnOn();
    fireEvent.change(addressOf(), { target: { value: 'a'.repeat(LIMITS.locationAddress + 1) } });

    expect(screen.getByText(/Texto inválido/)).toBeTruthy();
    expect(card()).toBeNull();
  });

  it('refuses hours with too many lines', async () => {
    await turnOn();
    fireEvent.change(hoursOf(), {
      target: {
        value: Array.from({ length: LIMITS.locationHoursLines + 1 }, () => 'x').join('\n'),
      },
    });

    expect(screen.getByText(/Horário inválido/)).toBeTruthy();
    expect(card()).toBeNull();
  });

  it('removes the directions link when the address is cleared', async () => {
    const user = await turnOn();
    await user.type(addressOf(), 'Rua A');
    expect(directions()).not.toBeNull();

    await user.clear(addressOf());

    expect(directions()).toBeNull();
  });

  it('undoes a typed address in one step per field', async () => {
    const user = await turnOn();
    await user.type(addressOf(), 'Rua A');
    fireEvent.blur(addressOf());
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(addressOf().value).toBe('');
    expect(directions()).toBeNull();
  });
});

const mapRow = () =>
  found(
    within(found(document.querySelector('aside')))
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText('Endereço e horário') !== null),
  );

describe('location app and its section', () => {
  it('takes the app away with its section and brings both back on undo', async () => {
    const user = await turnOn();
    fireEvent.change(addressOf(), { target: { value: 'Rua das Flores, 100' } });
    fireEvent.blur(addressOf());
    await user.click(screen.getByRole('tab', { name: 'Página' }));
    await user.click(within(mapRow()).getByRole('button', { name: 'Remover' }));

    expect(screen.queryByText('Onde nos encontrar', { selector: 'h2' })).toBeNull();
    expect(card()).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Apps' }));
    expect(screen.getAllByText('Desligado')).toHaveLength(11);

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(screen.getByText('Onde nos encontrar', { selector: 'h2' })).toBeTruthy();
    expect(directions()?.getAttribute('href')).toContain('Rua%20das%20Flores');
    await user.click(screen.getByRole('button', { name: 'Abrir: Endereço e horário' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(addressOf().value).toBe('Rua das Flores, 100');
  });

  it('keeps control characters out of the address', async () => {
    await turnOn();
    fireEvent.change(addressOf(), { target: { value: 'Rua A\u0007\u0000, 100\t' } });

    expect(directions()?.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%20100',
    );
    expect(document.querySelector('.mb-place-list dd')?.textContent).toBe('Rua A, 100');
  });

  it('turns odd spaces, hyphens and invisible marks of a pasted phone into plain ones', async () => {
    await turnOn();
    fireEvent.change(phoneOf(), { target: { value: '\u200E+55\u00A011 91234\u20135678\u200F' } });

    expect(phoneLink()?.getAttribute('href')).toBe('tel:+5511912345678');
    expect(phoneLink()?.textContent).toBe('+55 11 91234-5678');
    expect(screen.queryByText(/Telefone inválido/)).toBeNull();
  });

  it('hides the directions link for an address that would pass the Maps limit', async () => {
    await turnOn();
    fireEvent.change(addressOf(), { target: { value: '😀'.repeat(LIMITS.locationAddress) } });

    expect(card()).not.toBeNull();
    expect(directions()).toBeNull();
  });
});

describe('open app in the Apps tab', () => {
  it('stays open when the panel is collapsed and opened again from the same tab', async () => {
    const user = await openLocation();
    const tab = screen.getByRole('tab', { name: 'Apps' });
    await user.click(tab);
    await user.click(tab);

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });

  it('goes back to the list after another tab was used', async () => {
    const user = await openLocation();
    await user.click(screen.getByRole('tab', { name: 'Página' }));
    await user.click(screen.getByRole('tab', { name: 'Apps' }));

    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir: Endereço e horário' })).toBeTruthy();
  });
});

describe('hint on a map section without the app', () => {
  const hint = () => screen.queryByText(/Esta seção de mapa mostra só o título/);

  async function selectMap(user: ReturnType<typeof open>, withApp: boolean) {
    await user.click(screen.getByRole('tab', { name: 'Apps' }));
    await user.click(screen.getByRole('button', { name: 'Abrir: Endereço e horário' }));
    await user.click(switchOf());
    if (!withApp) await user.click(switchOf());
    await user.click(screen.getByRole('tab', { name: 'Página' }));
    await user.click(found(mapRow().querySelector('button')));
  }

  it('shows while the app is off and opens the app from a button', async () => {
    const user = open();
    await selectMap(user, false);

    expect(hint()).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Abrir o app Endereço e horário' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('tab', { name: 'Apps' }).getAttribute('aria-selected')).toBe('true');
  });

  it('does not show while the app uses the section', async () => {
    const user = open();
    await selectMap(user, true);

    expect(hint()).toBeNull();
  });
});
