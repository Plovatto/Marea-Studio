import { LIMITS } from '@marea/schema';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Send } from './autosave.ts';
import { found, open } from './render-editor.tsx';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const selectOf = (label: string) => screen.getByRole('combobox', { name: label });
const optionValues = (label: string) =>
  Array.from(selectOf(label).querySelectorAll('option'), (option) => option.value);
const day = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Dias de atendimento' })).getByRole('button', { name });
const confirmButton = () => screen.queryByRole('button', { name: 'Confirmar estes ajustes' });
const undo = () => screen.getByRole('button', { name: 'Desfazer' });
const serviceNames = () =>
  screen.getAllByLabelText<HTMLInputElement>('Nome do serviço').map((field) => field.value);

async function openBooking(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Agenda' }));
  return user;
}

async function turnOn(options: Parameters<typeof open>[0] = {}) {
  const user = await openBooking(options);
  await user.click(switchOf());
  return user;
}

describe('booking app form when the app is turned on', () => {
  it('shows no form while the app is off, and keeps the note about what visitors do on the page', async () => {
    await openBooking();

    expect(screen.queryByLabelText('Nome do serviço')).toBeNull();
    expect(screen.getByRole('note').textContent).toMatch(/escolhem serviço, dia e horário/u);
  });

  it('starts with one service named in the site language, weekdays, 09:00 to 18:00 and approval', async () => {
    await turnOn();

    expect(serviceNames()).toEqual(['Atendimento']);
    expect(selectOf('Duração')).toHaveProperty('value', '60');
    expect(day(/^seg/u).getAttribute('aria-pressed')).toBe('true');
    expect(day(/^sex/u).getAttribute('aria-pressed')).toBe('true');
    expect(day(/^sáb/u).getAttribute('aria-pressed')).toBe('false');
    expect(day(/^dom/u).getAttribute('aria-pressed')).toBe('false');
    expect(selectOf('Abre')).toHaveProperty('value', '540');
    expect(selectOf('Fecha')).toHaveProperty('value', '1080');
    expect(selectOf('Um horário a cada')).toHaveProperty('value', '30');
    expect(selectOf('Fuso horário')).not.toHaveProperty('value', '');
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: 'Eu aprovo cada pedido' }).checked,
    ).toBe(true);
    expect(selectOf('Fecha').querySelectorAll('option')).toHaveLength(96);
    expect(selectOf('Abre').querySelectorAll('option')).toHaveLength(96);
    expect(selectOf('Fuso horário').querySelectorAll('option')).toHaveLength(85);
  });

  it('takes the time zone of the browser when it is in the list, otherwise the default', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      ...Intl.DateTimeFormat().resolvedOptions(),
      timeZone: 'Europe/Lisbon',
    });
    await turnOn();

    expect(selectOf('Fuso horário')).toHaveProperty('value', 'Europe/Lisbon');
  });

  it('falls back to the default time zone when the browser zone is not in the list', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      ...Intl.DateTimeFormat().resolvedOptions(),
      timeZone: 'Etc/Unknown',
    });
    await turnOn();

    expect(selectOf('Fuso horário')).toHaveProperty('value', 'America/Sao_Paulo');
  });

  it('undoes turning the app on in one step', async () => {
    const user = await turnOn();
    await user.click(undo());

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByLabelText('Nome do serviço')).toBeNull();
  });
});

describe('booking app saved by the owner', () => {
  it('starts as not confirmed and is confirmed with the button, in one undoable step', async () => {
    const user = await turnOn();

    expect(screen.getByText(/Ainda não confirmada/u)).toBeTruthy();

    await user.click(found(confirmButton()));

    expect(confirmButton()).toBeNull();
    expect(screen.getByText('Ajustes confirmados.')).toBeTruthy();

    await user.click(undo());

    expect(screen.getByText(/Ainda não confirmada/u)).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('true');
  });

  it('counts any valid change as the owner saving the agenda', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('radio', { name: 'Confirmar sozinho' }));

    expect(confirmButton()).toBeNull();
    expect(screen.getByText('Ajustes confirmados.')).toBeTruthy();
  });

  it('does not count a refused change', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Fecha'), '480');

    expect(confirmButton()).not.toBeNull();
  });

  it('sends the saved agenda with the autosave and the revision it was based on', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const send = vi.fn<Send>(() => Promise.resolve({ type: 'saved', rev: 2 }));
    const user = await turnOn({ send });
    await user.click(found(confirmButton()));
    await act(() => vi.advanceTimersByTimeAsync(5000));

    const [sent, rev] = send.mock.calls.at(-1) ?? [];

    expect(rev).toBe(1);
    expect(sent?.apps.booking?.config.ownerSaved).toBe(true);
    expect(sent?.apps.booking?.config.services[0]?.name).toBe('Atendimento');
  });
});

describe('booking app keyboard focus', () => {
  it('moves focus to the confirmation text when the confirm button goes away', async () => {
    const user = await turnOn();
    await user.click(found(confirmButton()));

    expect(document.activeElement).toBe(screen.getByText('Ajustes confirmados.'));
  });

  it('does not take focus away while typing a name', async () => {
    const user = await turnOn();
    const field = screen.getByLabelText<HTMLInputElement>('Nome do serviço');
    await user.type(field, 'X');

    expect(document.activeElement).toBe(field);
  });

  it('moves focus to the next service name when a service is removed, or the previous for the last', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    const names = () => screen.getAllByLabelText<HTMLInputElement>('Nome do serviço');
    await user.click(screen.getByRole('button', { name: 'Remover serviço: Atendimento' }));

    expect(names()).toHaveLength(2);
    expect(document.activeElement).toBe(names()[0]);

    await user.click(
      screen.getAllByRole('button', { name: 'Remover serviço: Novo serviço' })[1] ?? document.body,
    );

    expect(names()).toHaveLength(1);
    expect(document.activeElement).toBe(names()[0]);
  });
});

describe('booking app services', () => {
  it('renames a service, refuses an empty or too long name, and undoes the typing in one step', async () => {
    const user = await turnOn();
    const field = () => screen.getByLabelText<HTMLInputElement>('Nome do serviço');
    await user.clear(field());

    expect(
      screen.getByText(`Use de 1 a ${String(LIMITS.bookingServiceName)} caracteres.`),
    ).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Atendimento' })).toBeTruthy();

    await user.type(field(), 'Corte');
    fireEvent.blur(field());

    expect(screen.getByRole('group', { name: 'Corte' })).toBeTruthy();

    await user.click(undo());

    expect(field().value).toBe('Atendimento');
  });

  it('never lets a name above the limit into the agenda', async () => {
    const user = await turnOn();
    const field = screen.getByLabelText<HTMLInputElement>('Nome do serviço');
    await user.clear(field);
    fireEvent.change(field, { target: { value: 'a'.repeat(LIMITS.bookingServiceName + 1) } });

    expect(screen.getByRole('group', { name: 'Atendimento' })).toBeTruthy();
    expect(screen.getByText(/Use de 1 a 60 caracteres/u)).toBeTruthy();
  });

  it('changes the duration of a service among the closed list only', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Duração'), '45');

    expect(selectOf('Duração')).toHaveProperty('value', '45');
    expect(optionValues('Duração')).toEqual(['15', '30', '45', '60', '90', '120']);
  });

  it('adds services up to the limit, then asks for no more, and keeps one at least', async () => {
    const user = await turnOn();

    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remover serviço: Atendimento' })
        .disabled,
    ).toBe(true);

    for (let count = 1; count < LIMITS.bookingServices; count += 1) {
      await user.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    }

    expect(serviceNames()).toHaveLength(LIMITS.bookingServices);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Adicionar serviço' }).disabled,
    ).toBe(true);
    expect(
      screen.getByText(`Você pode ter até ${String(LIMITS.bookingServices)} serviços.`),
    ).toBeTruthy();

    await user.click(
      screen.getAllByRole('button', { name: 'Remover serviço: Novo serviço' })[0] ?? document.body,
    );

    expect(serviceNames()).toHaveLength(LIMITS.bookingServices - 1);
  });

  it('undoes adding a service in one step', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('button', { name: 'Adicionar serviço' }));

    expect(serviceNames()).toEqual(['Atendimento', 'Novo serviço']);

    await user.click(undo());

    expect(serviceNames()).toEqual(['Atendimento']);
  });

  it('refuses a duration longer than the opening hours', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Abre'), '1020');
    await user.selectOptions(selectOf('Duração'), '90');

    expect(selectOf('Duração')).toHaveProperty('value', '60');
    expect(selectOf('Duração').getAttribute('aria-invalid')).toBe('true');
    expect(
      screen.getByRole('combobox', { name: 'Duração', description: /caber o serviço mais longo/u }),
    ).toBeTruthy();
    expect(selectOf('Abre').getAttribute('aria-invalid')).toBeNull();
  });
});

describe('booking app days and hours', () => {
  it('toggles open days and refuses to close every day', async () => {
    const user = await turnOn();
    await user.click(day(/^sáb/u));

    expect(day(/^sáb/u).getAttribute('aria-pressed')).toBe('true');

    for (const name of [/^seg/u, /^ter/u, /^qua/u, /^qui/u, /^sex/u, /^sáb/u]) {
      await user.click(day(name));
    }

    expect(day(/^sáb/u).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('Escolha pelo menos um dia.');
  });

  it('refuses a closing time that is not after the opening, and clears the message on a valid one', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Fecha'), '540');

    expect(selectOf('Fecha')).toHaveProperty('value', '1080');
    expect(selectOf('Fecha').getAttribute('aria-invalid')).toBe('true');
    expect(
      screen.getByRole('combobox', {
        name: 'Fecha',
        description: /fechamento deve ser depois da abertura/u,
      }),
    ).toBeTruthy();
    expect(selectOf('Abre').getAttribute('aria-invalid')).toBeNull();

    await user.selectOptions(selectOf('Fecha'), '1200');

    expect(selectOf('Fecha')).toHaveProperty('value', '1200');
    expect(selectOf('Fecha').getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryByText(/fechamento deve ser depois da abertura/u)).toBeNull();
  });

  it('drops the hours message on undo and redo, and when another change is made', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Fecha'), '1200');
    await user.selectOptions(selectOf('Fecha'), '540');

    expect(screen.getByText(/fechamento deve ser depois da abertura/u)).toBeTruthy();

    await user.click(undo());

    expect(selectOf('Fecha')).toHaveProperty('value', '1080');
    expect(screen.queryByText(/fechamento deve ser depois da abertura/u)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Refazer' }));

    expect(selectOf('Fecha')).toHaveProperty('value', '1200');
    expect(screen.queryByText(/fechamento deve ser depois da abertura/u)).toBeNull();

    await user.selectOptions(selectOf('Fecha'), '540');
    await user.selectOptions(selectOf('Um horário a cada'), '15');

    expect(screen.queryByText(/fechamento deve ser depois da abertura/u)).toBeNull();
  });

  it('allows closing at midnight and offers quarter hours only', async () => {
    const user = await turnOn();
    const values = optionValues('Fecha').map(Number);

    expect(values.every((value) => value % 15 === 0)).toBe(true);
    expect(values.at(-1)).toBe(1440);
    expect(values[0]).toBe(15);

    await user.selectOptions(selectOf('Fecha'), '1440');

    expect(selectOf('Fecha')).toHaveProperty('value', '1440');
  });

  it('changes the step, the time zone and the confirmation mode, each in its own undo step', async () => {
    const user = await turnOn();
    await user.selectOptions(selectOf('Um horário a cada'), '15');
    await user.selectOptions(selectOf('Fuso horário'), 'Asia/Tokyo');
    await user.click(screen.getByRole('radio', { name: 'Confirmar sozinho' }));

    expect(selectOf('Um horário a cada')).toHaveProperty('value', '15');
    expect(selectOf('Fuso horário')).toHaveProperty('value', 'Asia/Tokyo');

    await user.click(undo());

    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: 'Eu aprovo cada pedido' }).checked,
    ).toBe(true);
    expect(selectOf('Fuso horário')).toHaveProperty('value', 'Asia/Tokyo');

    await user.click(undo());

    expect(selectOf('Fuso horário')).not.toHaveProperty('value', 'Asia/Tokyo');
    expect(selectOf('Um horário a cada')).toHaveProperty('value', '15');
  });
});
