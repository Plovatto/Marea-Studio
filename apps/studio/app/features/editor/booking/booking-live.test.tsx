import { createTranslator, formatDuration } from '@marea/i18n';
import { bookingSend, contactSend } from '@marea/i18n/site';
import {
  BOOKING_ERRORS,
  bookingVersion,
  languagePage,
  LIMITS,
  siteSchema,
  sourceHashOf,
  type BookingError,
  type Site,
} from '@marea/schema';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import { site } from '../render-editor.tsx';
import {
  answerWith,
  expectNoLiveForm,
  FRAME,
  giveToken,
  renderOnPage,
  requestOf,
  SIMPLE_POST,
  STUDIO,
  stubFetch,
} from '../shared/visitor-frame.ts';

const SECTION = 'bookingsec1';
const NOW = Date.UTC(2027, 1, 25, 12);
const MONDAY = '2027-03-01';
const EMAIL = 'ana.private@example.test';

const booking = createSection('booking', SECTION, 'pt-BR');
if (booking.type !== 'booking') throw new Error('fixture');

const config = (patch: object = {}) => ({
  sectionId: SECTION,
  services: [
    {
      id: 'service0001',
      name: 'Corte',
      minutes: 60,
      price: { type: 'amount', amount_minor: 5000, currency: 'BRL' },
    },
  ],
  days: [1, 2, 3, 4, 5],
  opens: 540,
  closes: 720,
  step: 60,
  timeZone: 'America/Sao_Paulo',
  confirm: 'approval',
  ownerSaved: true,
  ...patch,
});

const withApp = (patch: object = {}, enabled = true, section = booking): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { booking: { enabled, config: config(patch) } },
  });

const versionOf = (target: Site) => {
  const found = target.apps.booking?.config;
  if (!found) throw new Error('fixture');
  return bookingVersion(found);
};

const page = (
  target: Site = withApp(),
  lang: Site['i18n']['main'] = 'pt-BR',
  frame: string | null = FRAME,
) => renderOnPage(target, lang, frame);

const COST = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  trailingZeroDisplay: 'stripIfInteger',
}).format(50);

const SENT = { ...contactSend.messages['pt-BR'], ...bookingSend.messages['pt-BR'] };

const text = createTranslator(bookingSend);

const saoPaulo = (day: number, hour: number, minute = 0) =>
  Date.UTC(2027, 2, day, hour + 3, minute);

const daySelect = () => screen.getByRole('combobox', { name: SENT.dayLabel });
const dayValues = () =>
  Array.from(daySelect().querySelectorAll('option'), (option) => option.value);
const dayValue = () => {
  const found = daySelect();
  return found instanceof HTMLSelectElement ? found.value : undefined;
};
const nameInput = () => screen.getByLabelText<HTMLInputElement>(SENT.nameLabel);
const phoneInput = () => screen.getByLabelText<HTMLInputElement>(SENT.phoneLabel);
const countrySelect = () => screen.getByRole('combobox', { name: SENT.countryLabel });
const countryField = () => {
  const found = countrySelect();
  if (!(found instanceof HTMLSelectElement)) throw new Error('no country field');
  return found;
};
const emailInput = () => screen.getByLabelText<HTMLInputElement>(SENT.emailLabel);
const submit = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: booking.content.button });
const theForm = () => {
  const found = document.querySelector('form');
  if (!found) throw new Error('no form');
  return found;
};
const radio = (index: number) => {
  const found = radios()[index];
  if (!found) throw new Error(`no time ${String(index)}`);
  return found;
};
const radios = () => screen.queryAllByRole<HTMLInputElement>('radio');
const labelsOfTimes = () => radios().map((radio) => radio.closest('label')?.textContent ?? '');

const fetcher = stubFetch();

type User = ReturnType<typeof userEvent.setup>;

interface Server {
  busy?: number[];
  read?: (day: string) => Promise<Response>;
  post?: () => Promise<Response>;
}

function serve(server: Server = {}) {
  fetcher.mockImplementation((input, init) => {
    if (init?.method === 'POST') {
      return (
        server.post?.() ?? answerWith({ ok: true, status: 'pending', serviceName: 'Corte' }, 201)
      );
    }
    const address = input instanceof Request ? input.url : String(input);
    const day = new URL(address).searchParams.get('day') ?? '';
    return server.read?.(day) ?? answerWith({ busy: server.busy ?? [] }, 200);
  });
}

interface Gate {
  open: (response: Response) => void;
  wait: Promise<Response>;
}

function gate(): Gate {
  const held: Gate = { open: () => undefined, wait: Promise.resolve(new Response()) };
  held.wait = new Promise<Response>((resolve) => {
    held.open = resolve;
  });
  return held;
}

const callsWith = (method: string) =>
  fetcher.mock.calls
    .map((call, index) => ({ call, index }))
    .filter(({ call }) => (call[1]?.method ?? 'GET') === method)
    .map(({ index }) => requestOf(fetcher, index));

const posts = () => callsWith('POST');
const reads = () => callsWith('GET');

const engage = () => {
  act(() => {
    daySelect().focus();
  });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  serve();
});

afterEach(() => {
  vi.useRealTimers();
});

async function showTimes(user: User) {
  await user.selectOptions(daySelect(), MONDAY);
  await waitFor(() => {
    expect(radios()).toHaveLength(3);
  });
}

async function pickTime(user: User, day = MONDAY, index = 0) {
  await user.selectOptions(daySelect(), day);
  await waitFor(() => {
    expect(radios().length).toBeGreaterThan(0);
  });
  await user.click(radio(index));
}

async function fillGuest(
  user: User,
  values: { name?: string; phone?: string; email?: string } = {},
) {
  await user.type(nameInput(), values.name ?? '  Ana Souza ');
  if (values.phone !== '') await user.type(phoneInput(), values.phone ?? '+55 11 91234-5678');
  if (values.email) await user.type(emailInput(), values.email);
}

async function ready(target: Site = withApp()) {
  const user = userEvent.setup();
  page(target);
  engage();
  giveToken('token-1');
  await pickTime(user);
  await fillGuest(user);
  return user;
}

async function sendAndSettle(user: User) {
  await user.click(submit());
  await screen.findByText(SENT.pendingTitle);
}

describe('the booking form on a published page', () => {
  it('draws the day, the guest fields and a submit button, and no preview', () => {
    page();

    expect(daySelect()).toBeTruthy();
    expect(nameInput().autocomplete).toBe('name');
    expect(nameInput().maxLength).toBe(LIMITS.bookingName);
    expect(phoneInput().type).toBe('tel');
    expect(phoneInput().autocomplete).toBe('tel');
    expect(emailInput().type).toBe('email');
    expect(submit().type).toBe('submit');
    expect(screen.queryByText(/Prévia: o agendamento/u)).toBeNull();
  });

  it.each([
    ['the page has no check frame', () => page(withApp(), 'pt-BR', null)],
    ['the app is off', () => page(withApp({}, false))],
    ['the owner has not saved the agenda', () => page(withApp({ ownerSaved: false }))],
    [
      'the items part is hidden',
      () => page(withApp({}, true, { ...booking, hide: { ...booking.hide, itens: true } })),
    ],
  ])('draws no live form when %s', (_name, draw) => {
    draw();

    expectNoLiveForm();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows the only service as text and several as a choice with length and price', () => {
    page();

    expect(screen.getByText(/^Corte · 60 min · R\$/u)).toBeTruthy();
    expect(screen.queryByLabelText(SENT.serviceLabel)).toBeNull();
    cleanup();
    const second = {
      id: 'service0002',
      name: 'Barba',
      minutes: 30,
      price: { type: 'on_request' },
    };
    page(withApp({ services: [...config().services, second] }));

    const choice = screen.getByRole('combobox', { name: SENT.serviceLabel });
    expect(
      within(choice)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([expect.stringMatching(/^Corte · 60 min · R\$/u), 'Barba · 30 min · Sob consulta']);
  });

  it('reads nothing until the visitor picks a day, then reads the busy times with the form version', async () => {
    const user = userEvent.setup();
    page();
    expect(reads()).toHaveLength(0);
    expect(screen.queryByRole('radio')).toBeNull();

    await user.selectOptions(daySelect(), MONDAY);
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });

    expect(reads()).toHaveLength(1);
    expect(reads()[0]?.url).toBe(
      `${STUDIO}/api/agenda/ocupados?form=${versionOf(withApp())}&day=${MONDAY}`,
    );
    expect(reads()[0]?.init).toMatchObject({
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
    });
  });
});

async function bookInEnglish(user: User) {
  await user.type(screen.getByLabelText('Your name'), 'Ana');
  await user.type(screen.getByLabelText('Phone'), '+55 11 91234-5678');
  await user.click(submit());
}

async function openRepeatedHour(user: User) {
  vi.setSystemTime(Date.UTC(2027, 9, 1));
  page(
    withApp({
      timeZone: 'America/New_York',
      days: [0, 1, 2, 3, 4, 5, 6],
      opens: 60,
      closes: 180,
      step: 30,
      services: [{ ...config().services[0], minutes: 30 }],
    }),
    'en',
  );
  act(() => {
    screen.getByLabelText('Day').focus();
  });
  giveToken();
  await user.selectOptions(screen.getByLabelText('Day'), '2027-11-07');
  await waitFor(() => {
    expect(radios()).toHaveLength(6);
  });
}

describe('free times', () => {
  it('lists the free times of the day in the zone of the site, whatever the zone of the visitor', async () => {
    const user = userEvent.setup();
    page(withApp({ timeZone: 'Asia/Tokyo' }));

    await user.selectOptions(daySelect(), MONDAY);
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });

    expect(labelsOfTimes()).toEqual(['9:00', '10:00', '11:00']);
    expect(screen.getByText(/^Horários em .+\.$/u)).toBeTruthy();
  });

  it('takes the busy times out of the list and counts what is left', async () => {
    serve({
      busy: [saoPaulo(1, 10), saoPaulo(1, 10, 15), saoPaulo(1, 10, 30), saoPaulo(1, 10, 45)],
    });
    const user = userEvent.setup();
    page();

    await user.selectOptions(daySelect(), MONDAY);
    await waitFor(() => {
      expect(radios()).toHaveLength(2);
    });

    expect(labelsOfTimes()).toEqual(['9:00', '11:00']);
    expect(screen.getByText(text('pt-BR', 'timesCount', { count: 2 }))).toBeTruthy();
  });

  it('says so when a day has no free time left', async () => {
    const full = [9, 10, 11].flatMap((hour) => [0, 15, 30, 45].map((m) => saoPaulo(1, hour, m)));
    serve({ busy: full });
    const user = userEvent.setup();
    page();

    await user.selectOptions(daySelect(), MONDAY);

    expect(await screen.findByText(SENT.timesNone)).toBeTruthy();
    expect(radios()).toHaveLength(0);
  });

  it('offers the last time of today exactly 2 hours ahead and drops it one minute later', async () => {
    const user = userEvent.setup();
    page();
    expect(dayValues()).toContain('2027-02-25');
    await user.selectOptions(daySelect(), '2027-02-25');
    await waitFor(() => {
      expect(radios()).toHaveLength(1);
    });
    expect(labelsOfTimes()).toEqual(['11:00']);
    cleanup();

    vi.setSystemTime(NOW + 60_000);
    page();
    expect(dayValues()).not.toContain('2027-02-25');
  });

  it('offers no closed weekday, no past day and nothing past the window of 60 days', () => {
    page();
    const values = dayValues().filter(Boolean);

    expect(values).not.toContain('2027-02-27');
    expect(values).not.toContain('2027-02-28');
    expect(values).not.toContain('2027-02-24');
    expect(values[0]).toBe('2027-02-25');
    expect(values.at(-1)).toBe('2027-04-26');
    expect(values).not.toContain('2027-04-27');
  });

  it('numbers the repeated hour of a clock change by its zone name', async () => {
    await openRepeatedHour(userEvent.setup());

    const labels = labelsOfTimes();
    expect(new Set(labels).size).toBe(6);
    expect(labels.filter((label) => label.includes('EDT'))).toHaveLength(2);
    expect(labels.filter((label) => label.includes('EST'))).toHaveLength(4);
  });

  it('names the zone in the done text when the booked hour repeats', async () => {
    const user = userEvent.setup();
    await openRepeatedHour(user);
    await user.click(radio(2));
    await bookInEnglish(user);

    const notice = (await screen.findByText('Request sent')).closest('[role="status"]');
    expect(notice?.textContent).toContain('EST');
  });

  it('leaves the zone name out of the done text when the hour does not repeat', async () => {
    const user = await ready();

    await sendAndSettle(user);

    expect(screen.getByText(SENT.pendingTitle).closest('[role="status"]')?.textContent).not.toMatch(
      /GMT|BRT/u,
    );
  });

  it('keeps the time list in step with the day: a late answer for an earlier day is ignored', async () => {
    const slow = gate();
    serve({ read: (day) => (day === MONDAY ? slow.wait : answerWith({ busy: [] }, 200)) });
    const user = userEvent.setup();
    page();

    await user.selectOptions(daySelect(), MONDAY);
    await user.selectOptions(daySelect(), '2027-03-02');
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });
    await act(async () => {
      slow.open(
        await answerWith({ busy: [saoPaulo(1, 9), saoPaulo(1, 9, 15), saoPaulo(1, 9, 30)] }, 200),
      );
    });

    expect(dayValue()).toBe('2027-03-02');
    expect(radios()).toHaveLength(3);
  });

  it('says when the times cannot be loaded and reads again on request', async () => {
    serve({ read: () => Promise.reject(new TypeError('offline')) });
    const user = userEvent.setup();
    page();

    await user.selectOptions(daySelect(), MONDAY);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(SENT.timesFailed);
    expect(alert.textContent).toContain(SENT.network);

    serve();
    await user.click(screen.getByRole('button', { name: SENT.retry }));
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });
    expect(reads()).toHaveLength(2);
    expect(document.activeElement?.id).toBe(`${SECTION}-time`);
  });

  it.each([
    ['booking.stale', SENT['booking.stale']],
    ['booking.unavailable', SENT['booking.unavailable']],
  ])('says %s when reading and offers no retry', async (code, message) => {
    serve({ read: () => answerWith({ error: code }, 409) });
    const user = userEvent.setup();
    page();

    await user.selectOptions(daySelect(), MONDAY);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(message);
    expect(screen.queryByRole('button', { name: SENT.retry })).toBeNull();
  });
});

describe('the guest and the choice are checked before anything is sent', () => {
  it('asks for a day first and focuses it', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();

    await user.click(submit());

    expect(posts()).toHaveLength(0);
    expect(screen.getByText(SENT.dayMissing)).toBeTruthy();
    expect(daySelect().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(daySelect());
  });

  it('asks for a time when the day has one to pick and focuses the list', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await user.selectOptions(daySelect(), MONDAY);
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });

    await user.click(submit());

    expect(posts()).toHaveLength(0);
    expect(screen.getByText(SENT.timeMissing)).toBeTruthy();
    expect(document.activeElement?.tagName).toBe('FIELDSET');
  });

  it.each([
    ['a blank name', { name: '   ' }, nameInput, SENT.nameMissing],
    ['no phone and no e-mail', { phone: '' }, phoneInput, SENT.contactMissing],
    ['a phone that is not one', { phone: 'abc' }, phoneInput, SENT.contactInvalid],
    [
      'a national number too long for the country',
      { phone: '11 98888 77770 1' },
      phoneInput,
      SENT.contactInvalid,
    ],
    [
      'an e-mail that is not one',
      { phone: '', email: 'not an e-mail' },
      emailInput,
      SENT.contactInvalid,
    ],
  ])('refuses %s, names the field and sends nothing', async (_label, guest, control, message) => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await pickTime(user);
    await fillGuest(user, guest);

    await user.click(submit());

    expect(posts()).toHaveLength(0);
    expect(screen.getByText(message)).toBeTruthy();
    expect(control().getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(control().getAttribute('aria-describedby') ?? ''),
    ).not.toBeNull();
    expect(document.activeElement).toBe(control());
  });

  it('accepts an e-mail alone and clears the message of a field once it is edited', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await pickTime(user);
    await fillGuest(user, { phone: '' });
    await user.click(submit());
    expect(screen.getByText(SENT.contactMissing)).toBeTruthy();

    await user.type(emailInput(), EMAIL);

    expect(screen.queryByText(SENT.contactMissing)).toBeNull();
    await sendAndSettle(user);
    expect(posts()[0]?.body).toMatchObject({ phone: '', email: EMAIL });
  });
});

describe('sending a request', () => {
  it('posts the service, the start, the guest, the form version and the token as a simple request', async () => {
    const user = await ready();

    await sendAndSettle(user);

    expect(posts()).toHaveLength(1);
    const { url, init, body } = posts()[0] ?? { url: '', init: undefined, body: {} };
    expect(url).toBe(`${STUDIO}/api/agenda/reservar`);
    expect(init).toMatchObject(SIMPLE_POST);
    expect(Object.keys(body).sort((a, b) => a.localeCompare(b))).toEqual([
      'email',
      'form',
      'name',
      'phone',
      'phoneCountry',
      'requestId',
      'serviceId',
      'start',
      'turnstile',
    ]);
    expect(body).toMatchObject({
      serviceId: 'service0001',
      start: saoPaulo(1, 9),
      name: 'Ana Souza',
      phone: '+5511912345678',
      phoneCountry: 'BR',
      email: '',
      form: versionOf(withApp()),
      turnstile: 'token-1',
    });
    expect(body.requestId).toMatch(/^[A-Za-z0-9_-]{16,64}$/u);
  });

  it('draws the country of the phone before the phone, set to the country of the agenda zone', () => {
    page();

    expect(countryField().value).toBe('BR');
    expect(countryField().getAttribute('autocomplete')).toBe('country');
    const labels = Array.from(countryField().options, (option) => option.text);
    expect(labels).toContain('Brasil (+55)');
    expect(labels).toContain('Portugal (+351)');
    expect(labels).toEqual([...labels].sort((left, right) => left.localeCompare(right, 'pt-BR')));
    expect(
      countrySelect().compareDocumentPosition(phoneInput()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    cleanup();
    page(withApp({ timeZone: 'Europe/Lisbon' }));
    expect(countryField().value).toBe('PT');
  });

  it('sends the phone with its country code written in full, whatever way it was typed', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken('token-1');
    await pickTime(user);
    await fillGuest(user, { phone: '(11) 91234-5678' });

    await sendAndSettle(user);

    expect(posts()[0]?.body).toMatchObject({ phone: '+5511912345678', phoneCountry: 'BR' });
  });

  it('uses the country the visitor picked', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken('token-1');
    await pickTime(user);
    await user.selectOptions(countrySelect(), 'PT');
    await fillGuest(user, { phone: '912 345 678' });

    await sendAndSettle(user);

    expect(posts()[0]?.body).toMatchObject({ phone: '+351912345678', phoneCountry: 'PT' });
  });

  it('keeps a number typed with 00 whatever country is picked', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken('token-1');
    await pickTime(user);
    await user.selectOptions(countrySelect(), 'US');
    await fillGuest(user, { phone: '0055 11 91234-5678' });

    await sendAndSettle(user);

    expect(posts()[0]?.body).toMatchObject({ phone: '+5511912345678', phoneCountry: 'US' });
  });

  it('refuses a number that fits no country, sends nothing and clears the message on a new country', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken('token-1');
    await pickTime(user);
    await fillGuest(user, { phone: '912 345 678 9' });
    await user.selectOptions(countrySelect(), 'PT');

    await user.click(submit());

    expect(posts()).toHaveLength(0);
    expect(screen.getByText(SENT.contactInvalid)).toBeTruthy();
    await user.selectOptions(countrySelect(), 'BR');
    expect(screen.queryByText(SENT.contactInvalid)).toBeNull();
  });

  it('shows the price of the service next to it on the form and again in the confirmation', async () => {
    const user = await ready();

    const line = document.querySelector('.mb-booking-service')?.textContent ?? '';
    expect(line.replaceAll(/\s/gu, ' ')).toBe(`Corte · 60 min · ${COST}`.replaceAll(/\s/gu, ' '));
    await sendAndSettle(user);

    const notice = screen.getByText(SENT.pendingTitle).closest('[role="status"]');
    expect(notice?.textContent).toContain(`Corte (${COST}), `);
  });

  it('writes a service that is priced on request without a number in the confirmation', async () => {
    serve({ post: () => answerWith({ ok: true, status: 'pending', serviceName: 'Barba' }, 201) });
    const barba = { id: 'service0001', name: 'Barba', minutes: 30, price: { type: 'on_request' } };
    const user = await ready(withApp({ services: [barba] }));

    await sendAndSettle(user);

    const notice = screen.getByText(SENT.pendingTitle).closest('[role="status"]');
    expect(notice?.textContent).toContain('Barba (Sob consulta), ');
  });

  it('says the request is pending with the service, the day in the zone of the site and the hold time', async () => {
    const user = await ready();

    await sendAndSettle(user);

    const when = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(saoPaulo(1, 9));
    const notice = screen.getByText(SENT.pendingTitle).closest<HTMLElement>('[role="status"]');
    if (!notice) throw new Error('no notice');
    expect(notice.textContent).toContain(
      text('pt-BR', 'pendingText', {
        service: `Corte (${COST})`,
        when,
        duration: formatDuration('pt-BR', 'hour', LIMITS.bookingPendingHours),
      }),
    );
    expect(document.activeElement).toBe(notice);
  });

  it('says the booking is confirmed when the server answers confirmed', async () => {
    serve({ post: () => answerWith({ ok: true, status: 'confirmed', serviceName: 'Corte' }, 201) });
    const user = await ready(withApp({ confirm: 'auto' }));

    await user.click(submit());

    expect(await screen.findByText(SENT.confirmedTitle)).toBeTruthy();
    expect(screen.queryByText(SENT.pendingTitle)).toBeNull();
  });

  it('names the service as the server booked it when it was renamed after the page was opened', async () => {
    serve({
      post: () => answerWith({ ok: true, status: 'pending', serviceName: 'Retorno' }, 201),
    });
    const user = await ready();

    await user.click(submit());

    const notice = (await screen.findByText(SENT.pendingTitle)).closest('[role="status"]');
    expect(notice?.textContent).toContain(`Retorno (${COST}),`);
    expect(notice?.textContent).not.toContain('Corte');
  });

  it('lets the visitor book another time with the form emptied and the first field focused', async () => {
    const user = await ready();
    await sendAndSettle(user);

    await user.click(screen.getByRole('button', { name: SENT.another }));

    expect(nameInput().value).toBe('');
    expect(phoneInput().value).toBe('');
    expect(dayValue()).toBe('');
    expect(radios()).toHaveLength(0);
    expect(document.activeElement).toBe(daySelect());
  });

  it('sends one request however often the button is pressed while it is in flight', async () => {
    const reply = gate();
    serve({ post: () => reply.wait });
    const user = await ready();

    await user.click(submit());
    fireEvent.submit(theForm());
    fireEvent.submit(theForm());

    expect(posts()).toHaveLength(1);
    await act(async () => {
      reply.open(await answerWith({ ok: true, status: 'pending', serviceName: 'Corte' }, 201));
    });
    await screen.findByText(SENT.pendingTitle);
    expect(posts()).toHaveLength(1);
  });

  it('cannot be sent until the visitor check gives a token', () => {
    page();
    engage();

    expect(submit().disabled).toBe(true);
    giveToken();

    expect(submit().disabled).toBe(false);
  });
});

describe('repeating and changing a request', () => {
  const idOf = (call: number) => String(posts()[call]?.body.requestId);

  it('repeats the same request id when nothing changed after a failure, so a retry books once', async () => {
    serve({ post: () => Promise.reject(new TypeError('offline')) });
    const user = await ready();
    await user.click(submit());
    expect((await screen.findByRole('alert')).textContent).toBe(SENT.network);

    serve();
    giveToken('token-2');
    await sendAndSettle(user);

    expect(posts()).toHaveLength(2);
    expect(idOf(1)).toBe(idOf(0));
  });

  it.each([
    [
      'the time',
      async (user: User) => {
        await user.click(radio(1));
      },
    ],
    [
      'the guest name',
      async (user: User) => {
        await user.type(nameInput(), 'x');
      },
    ],
    [
      'the e-mail',
      async (user: User) => {
        await user.type(emailInput(), EMAIL);
      },
    ],
    [
      'the day',
      async (user: User) => {
        await user.selectOptions(daySelect(), '2027-03-02');
        await waitFor(() => {
          expect(radios()).toHaveLength(3);
        });
        await user.click(radio(0));
      },
    ],
  ])('takes a new request id when the visitor changes %s after a failure', async (_label, edit) => {
    serve({ post: () => Promise.reject(new TypeError('offline')) });
    const user = await ready();
    await user.click(submit());
    await screen.findByRole('alert');

    serve();
    await edit(user);
    giveToken('token-2');
    await sendAndSettle(user);

    expect(idOf(1)).not.toBe(idOf(0));
  });

  it('takes a new request id when the visitor changes the service after a failure', async () => {
    const second = { id: 'service0002', name: 'Barba', minutes: 30, price: { type: 'on_request' } };
    serve({ post: () => Promise.reject(new TypeError('offline')) });
    const user = await ready(withApp({ services: [...config().services, second] }));
    await user.click(submit());
    await screen.findByRole('alert');

    serve();
    await user.selectOptions(screen.getByLabelText(SENT.serviceLabel), 'service0002');
    await user.click(radio(0));
    giveToken('token-2');
    await sendAndSettle(user);

    expect(idOf(1)).not.toBe(idOf(0));
    expect(posts()[1]?.body.serviceId).toBe('service0002');
  });

  it('uses a new request id for the next booking after one was made', async () => {
    const user = await ready();
    await sendAndSettle(user);
    await user.click(screen.getByRole('button', { name: SENT.another }));
    giveToken('token-2');
    await pickTime(user);
    await fillGuest(user);

    await sendAndSettle(user);

    expect(idOf(1)).not.toBe(idOf(0));
  });
});

describe('answers of the server', () => {
  const ANSWERS: [BookingError, number][] = [
    ['request.invalid', 400],
    ['captcha.failed', 400],
    ['request.rate_limited', 429],
    ['request.forbidden', 403],
    ['booking.unavailable', 409],
    ['booking.stale', 409],
    ['booking.taken', 409],
    ['booking.not_offered', 409],
    ['booking.full', 409],
    ['error.unexpected', 500],
  ];

  it('covers every code of the booking endpoints', () => {
    expect(ANSWERS.map(([code]) => code).sort((a, b) => a.localeCompare(b))).toEqual(
      [...BOOKING_ERRORS].sort((a, b) => a.localeCompare(b)),
    );
  });

  it.each(ANSWERS)(
    'shows the translated text for %s and never the raw code',
    async (code, status) => {
      serve({ post: () => answerWith({ error: code }, status) });
      const user = await ready();

      await user.click(submit());

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(SENT[code]);
      expect(alert.textContent).not.toContain(code);
      expect(document.activeElement).toBe(alert);
    },
  );

  it.each([
    ['network', () => Promise.reject(new TypeError('offline')), SENT.network],
    ['timeout', () => Promise.reject(new DOMException('slow', 'TimeoutError')), SENT.timeout],
    [
      'an answer that is not JSON',
      () => Promise.resolve(new Response('<html>', { status: 502 })),
      SENT['error.unexpected'],
    ],
  ])('says the right thing for %s', async (_label, post, message) => {
    serve({ post });
    const user = await ready();

    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });

  it('asks for a new check after a failed one and keeps what the visitor typed', async () => {
    serve({ post: () => answerWith({ error: 'captcha.failed' }, 400) });
    const user = await ready();

    await user.click(submit());
    await screen.findByRole('alert');

    expect(submit().disabled).toBe(true);
    expect(nameInput().value).toBe('  Ana Souza ');
    giveToken('token-2');
    expect(submit().disabled).toBe(false);
  });

  it.each(['booking.taken', 'booking.not_offered'] as const)(
    'on %s reads the busy times again, drops the time and keeps the guest',
    async (code) => {
      let taken = false;
      serve({
        post: () => answerWith({ error: code }, 409),
        read: () =>
          answerWith(
            {
              busy: taken
                ? [saoPaulo(1, 9), saoPaulo(1, 9, 15), saoPaulo(1, 9, 30), saoPaulo(1, 9, 45)]
                : [],
            },
            200,
          ),
      });
      const user = await ready();
      taken = true;

      await user.click(submit());

      await waitFor(() => {
        expect(labelsOfTimes()).toEqual(['10:00', '11:00']);
      });
      expect(reads()).toHaveLength(2);
      expect(radios().every((radio) => !radio.checked)).toBe(true);
      expect(nameInput().value).toBe('  Ana Souza ');
      expect((await screen.findAllByRole('alert'))[0]?.textContent).toBe(SENT[code]);
    },
  );

  it('lets the visitor pick another time after "taken" and book it with a new request id', async () => {
    serve({ post: () => answerWith({ error: 'booking.taken' }, 409) });
    const user = await ready();
    await user.click(submit());
    await screen.findByRole('alert');
    await waitFor(() => {
      expect(reads()).toHaveLength(2);
    });

    serve();
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });
    await user.click(radio(2));
    giveToken('token-2');
    await sendAndSettle(user);

    expect(posts()[1]?.body.start).toBe(saoPaulo(1, 11));
    expect(posts()[1]?.body.requestId).not.toBe(posts()[0]?.body.requestId);
  });
});

describe('a translated page', () => {
  it('asks and books with the form version of the source language', async () => {
    const source = withApp();
    const translated = siteSchema.parse({
      ...source,
      i18n: { ...source.i18n, enabled: ['pt-BR'], overrides: {} },
      apps: {
        ...source.apps,
        translation: {
          enabled: true,
          config: { languages: ['en'], switcher: 'top', doNotTranslate: [] },
        },
      },
      translations: {
        en: {
          'apps.booking.config.services.0.name': {
            text: 'Haircut',
            sourceHash: sourceHashOf('Corte'),
            status: 'translated',
          },
        },
      },
    });
    const english = languagePage(translated, 'en');
    const user = userEvent.setup();
    page(english, 'en');
    act(() => {
      screen.getByLabelText('Day').focus();
    });
    giveToken();

    expect(screen.getByText(/^Haircut · 60 min/u)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Day'), MONDAY);
    await waitFor(() => {
      expect(radios()).toHaveLength(3);
    });
    await user.click(radio(0));
    await bookInEnglish(user);
    await screen.findByText('Request sent');

    expect(reads()[0]?.url).toContain(`form=${versionOf(source)}`);
    expect(posts()[0]?.body.form).toBe(versionOf(source));
  });
});

describe('accessibility', () => {
  it('labels every control, groups the times and marks the page language texts', async () => {
    const user = userEvent.setup();
    page();

    await showTimes(user);

    const group = screen.getByRole('group', { name: SENT.timesLabel });
    expect(within(group).getAllByRole('radio')).toHaveLength(3);
    for (const control of [nameInput(), phoneInput(), emailInput(), ...radios()]) {
      expect(control.labels?.length ?? 0).toBeGreaterThan(0);
    }
    expect(screen.getByRole('combobox', { name: SENT.dayLabel })).toBeTruthy();
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  });

  it('moves between the times with the arrow keys and picks with the keyboard', async () => {
    const user = userEvent.setup();
    page();
    await showTimes(user);

    radios()[0]?.focus();
    await user.keyboard('{ArrowDown}');

    expect(radios()[1]?.checked).toBe(true);
  });

  it('disables the controls while a request is in flight', async () => {
    serve({ post: () => new Promise<Response>(() => undefined) });
    const user = await ready();

    await user.click(submit());

    expect(document.querySelector('fieldset.mb-contact-fields')?.hasAttribute('disabled')).toBe(
      true,
    );
  });
});
