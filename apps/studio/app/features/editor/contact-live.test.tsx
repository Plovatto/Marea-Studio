import { renderSite, SubscribeFrame } from '@marea/blocks';
import { contactSend } from '@marea/i18n';
import {
  CONTACT_ERRORS,
  contactSignature,
  LANGUAGES,
  LIMITS,
  siteSchema,
  type Site,
} from '@marea/schema';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../lib/sections.ts';
import { site } from './render-editor.tsx';
import { FRAME, fromFrame, giveToken, requestOf, STUDIO } from './visitor-frame.ts';

const SECTION = 'contactsec1';
const EMAIL = 'ana.private@example.test';
const MESSAGE = 'a private sentence nobody else should read';

const contact = createSection('contact', SECTION, 'pt-BR');
if (contact.type !== 'contact') throw new Error('fixture');
const [nameId, emailId, messageId] = contact.items.map((item) => item.id);

const withApp = (enabled = true, section = contact): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { contact_form: { enabled, config: { sectionId: SECTION, notify: true } } },
  });

const page = (
  target: Site = withApp(),
  lang: Site['i18n']['main'] = 'pt-BR',
  frame: string | null = FRAME,
) =>
  render(
    <SubscribeFrame value={frame ?? undefined}>
      {renderSite(target, lang, undefined, undefined, false)}
    </SubscribeFrame>,
  );

const nameInput = () => screen.getByLabelText<HTMLInputElement>(/^Nome/u);
const emailInput = () => screen.getByLabelText<HTMLInputElement>(/^E-mail/u);
const messageInput = () => screen.getByLabelText<HTMLTextAreaElement>(/^Mensagem/u);
const submit = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: contact.content.button });

const SENT = contactSend.messages['pt-BR'];

const engage = () => {
  act(() => {
    nameInput().focus();
  });
};

const answer = (body: unknown, status = 201) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const fetcher = vi.fn<typeof fetch>();

type User = ReturnType<typeof userEvent.setup>;

async function fill(user: User, values: { name?: string; email?: string; message?: string } = {}) {
  await user.type(nameInput(), values.name ?? '  Ana Souza ');
  await user.type(emailInput(), values.email ?? EMAIL);
  await user.type(messageInput(), values.message ?? MESSAGE);
}

async function ready(target: Site = withApp()) {
  const user = userEvent.setup();
  page(target);
  engage();
  giveToken('token-1');
  await fill(user);
  return user;
}

const sent = (call = 0) => requestOf(fetcher, call);

async function resendAfterFailure(user: User, edit?: (user: User) => Promise<void>) {
  await user.click(submit());
  await screen.findByRole('alert');
  await edit?.(user);
  giveToken('token-2');
  await user.click(submit());
  await screen.findByText(SENT.sentTitle);
}

beforeEach(() => {
  fetcher.mockReset();
  fetcher.mockImplementation(() => answer({ ok: true }));
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('contact form on a published page', () => {
  it('draws a form with one enabled control per field and a submit button', () => {
    page();

    expect(nameInput().disabled).toBe(false);
    expect(emailInput().disabled).toBe(false);
    expect(messageInput().disabled).toBe(false);
    expect(submit().type).toBe('submit');
    expect(document.querySelector('form.mb-contact-form')).not.toBeNull();
    expect(screen.queryByText(/Prévia/u)).toBeNull();
  });

  it.each([
    ['there is no check frame on the page', () => page(withApp(), 'pt-BR', null)],
    ['the app is off', () => page(withApp(false))],
    [
      'the items part is hidden',
      () => page(withApp(true, { ...contact, hide: { ...contact.hide, itens: true } })),
    ],
  ])('draws no live form when %s', (_name, draw) => {
    draw();

    expect(document.querySelector('form.mb-contact-form')).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('keeps the disabled drawing when there is no check frame', () => {
    page(withApp(), 'pt-BR', null);

    expect(document.querySelector('fieldset.mb-contact-fields')?.hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByText(/Prévia/u)).toBeTruthy();
  });

  it('puts the right attributes and limits on each control', () => {
    page();

    expect(nameInput().autocomplete).toBe('name');
    expect(nameInput().maxLength).toBe(LIMITS.contactName);
    expect(emailInput().type).toBe('email');
    expect(emailInput().maxLength).toBe(254);
    expect(messageInput().maxLength).toBe(LIMITS.contactLongText);
    expect(nameInput().required).toBe(true);
    expect(messageInput().required).toBe(false);
  });

  it('loads no check frame until the visitor touches the form', () => {
    page();

    expect(document.querySelector('iframe')).toBeNull();
    expect(submit().disabled).toBe(true);
    expect(screen.queryByText('Fazendo a verificação de segurança…')).toBeNull();
    engage();

    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    expect(screen.getByText('Fazendo a verificação de segurança…')).toBeTruthy();
  });

  it('cannot be sent until the visitor check gives a token, and says so', () => {
    page();
    engage();

    expect(submit().disabled).toBe(true);
    expect(screen.getByText('Fazendo a verificação de segurança…')).toBeTruthy();
    giveToken();

    expect(submit().disabled).toBe(false);
    expect(screen.queryByText('Fazendo a verificação de segurança…')).toBeNull();
  });

  it('puts the sandboxed frame of the studio in the form', () => {
    page();
    engage();
    const iframe = document.querySelector('iframe');

    expect(iframe?.src.startsWith(FRAME)).toBe(true);
    expect(iframe?.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('says so when the token expires and waits for a new one', () => {
    page();
    engage();
    giveToken();
    fromFrame({ type: 'marea.check.reset' });

    expect(submit().disabled).toBe(true);
    expect(
      screen.getByText('A verificação de segurança expirou. Estamos fazendo outra.'),
    ).toBeTruthy();
    giveToken('token-2');

    expect(submit().disabled).toBe(false);
  });

  it('shows a failed check and tries again on request', async () => {
    const user = userEvent.setup();
    page();
    engage();
    fromFrame({ type: 'marea.check.error', code: 'failed' });

    expect(screen.getByText('Não foi possível fazer a verificação de segurança.')).toBeTruthy();
    expect(submit().disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    giveToken('after-retry');

    expect(submit().disabled).toBe(false);
  });
});

describe('sending', () => {
  it('posts a simple request with the answers keyed by field, the form signature and the token', async () => {
    const user = await ready();

    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    const { url, init, body } = sent();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(url).toBe(`${STUDIO}/api/contato/enviar`);
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
    });
    expect(Object.keys(body).sort((a, b) => a.localeCompare(b))).toEqual([
      'answers',
      'form',
      'requestId',
      'turnstile',
    ]);
    expect(body.turnstile).toBe('token-1');
    expect(body.requestId).toMatch(/^[A-Za-z0-9_-]{16,64}$/u);
    expect(body.form).toBe(contactSignature(contact.items));
    expect(body.answers).toEqual({
      [nameId ?? '']: '  Ana Souza ',
      [emailId ?? '']: EMAIL,
      [messageId ?? '']: MESSAGE,
    });
  });

  it('sends emoji, accents and line breaks as they were typed', async () => {
    const user = await ready();
    const text = `Olá 😀\nPreço: R$ 10,00 — ação\n${'ü'.repeat(300)}`;
    fireEvent.change(messageInput(), { target: { value: text } });

    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    expect((sent().body.answers as Record<string, string>)[messageId ?? '']).toBe(text);
  });

  it('sends the largest message the form takes', async () => {
    const user = await ready();
    fireEvent.change(messageInput(), { target: { value: 'a'.repeat(LIMITS.contactLongText) } });

    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    expect((sent().body.answers as Record<string, string>)[messageId ?? '']).toHaveLength(
      LIMITS.contactLongText,
    );
  });

  it('refuses a message above 8 KB before sending, in bytes, and keeps the text and the token', async () => {
    const user = await ready();
    const cjk = '日'.repeat(2900);
    fireEvent.change(messageInput(), { target: { value: cjk } });

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect((await screen.findByRole('alert')).textContent).toBe(SENT.tooLong);
    expect(messageInput().value).toBe(cjk);
    expect(submit().disabled).toBe(false);
    fireEvent.change(messageInput(), { target: { value: '日'.repeat(1000) } });
    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('checks the fields first: names the wrong ones, focuses the first and sends nothing', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await user.type(emailInput(), 'not an e-mail');

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getAllByText(SENT.invalidField)).toHaveLength(2);
    expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    expect(emailInput().getAttribute('aria-invalid')).toBe('true');
    expect(messageInput().getAttribute('aria-invalid')).toBeNull();
    expect(document.activeElement).toBe(nameInput());
    expect(
      document.getElementById(nameInput().getAttribute('aria-describedby') ?? ''),
    ).not.toBeNull();
  });

  it('takes the corrections and sends', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await user.click(submit());
    await fill(user, { message: 'x' });

    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    expect(screen.queryByText(SENT.invalidField)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('treats a blank optional field as fine and a blank required one as wrong', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await user.type(nameInput(), '   ');
    await user.type(emailInput(), EMAIL);

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect(nameInput().getAttribute('aria-invalid')).toBe('true');
    expect(messageInput().getAttribute('aria-invalid')).toBeNull();
  });

  it('shows that it is sending, locks the fields and ignores a second press', async () => {
    const pending: { resolve?: (response: Response) => void } = {};
    fetcher.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          pending.resolve = resolve;
        }),
    );
    const user = await ready();

    await user.click(submit());

    expect(screen.getByText('Enviando…')).toBeTruthy();
    expect(submit().disabled).toBe(true);
    expect(nameInput().matches(':disabled')).toBe(true);
    const form = document.querySelector('form.mb-contact-form');
    if (!form) throw new Error('no form');
    fireEvent.submit(form);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => {
      pending.resolve?.(new Response('{"ok":true}', { status: 201 }));
      await Promise.resolve();
    });
    await screen.findByText(SENT.sentTitle);
  });
});

describe('after a message was sent', () => {
  it('hides the form, confirms in the page language and moves the focus to the confirmation', async () => {
    const user = await ready();

    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    expect(screen.getByText(SENT.sent)).toBeTruthy();
    expect(document.querySelector<HTMLFormElement>('form.mb-contact-form')?.hidden).toBe(true);
    expect(document.activeElement?.textContent).toContain(SENT.sentTitle);
  });

  it('starts another message with empty fields, a new request id and a new token', async () => {
    const user = await ready();
    await user.click(submit());
    await screen.findByText(SENT.sentTitle);

    await user.click(screen.getByRole('button', { name: SENT.another }));

    expect(document.querySelector<HTMLFormElement>('form.mb-contact-form')?.hidden).toBe(false);
    expect(nameInput().value).toBe('');
    expect(messageInput().value).toBe('');
    expect(document.activeElement).toBe(nameInput());
    expect(submit().disabled).toBe(true);
    giveToken('token-2');
    await fill(user, { message: 'second' });
    await user.click(submit());
    await waitFor(() => {
      expect(fetcher).toHaveBeenCalledTimes(2);
    });

    expect(sent(1).body.turnstile).toBe('token-2');
    expect(sent(1).body.requestId).not.toBe(sent(0).body.requestId);
  });

  it.each(LANGUAGES)('confirms in %s', async (lang) => {
    const user = userEvent.setup();
    page(withApp(), lang);
    engage();
    giveToken();
    await fill(user);

    await user.click(submit());

    expect(await screen.findByText(contactSend.messages[lang].sentTitle)).toBeTruthy();
    expect(screen.getByText(contactSend.messages[lang].sent)).toBeTruthy();
  });
});

describe('when the send fails', () => {
  const failures = CONTACT_ERRORS.map((code) => [code] as const);

  it.each(failures)(
    'shows the words of %s, keeps what was typed and asks for a new token',
    async (code) => {
      fetcher.mockImplementation(() => answer({ error: code }, 409));
      const user = await ready();

      await user.click(submit());

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(SENT[code]);
      expect(document.activeElement).toBe(alert);
      expect(nameInput().value).toBe('  Ana Souza ');
      expect(messageInput().value).toBe(MESSAGE);
      expect(submit().disabled).toBe(true);
      expect(document.querySelector<HTMLFormElement>('form.mb-contact-form')?.hidden).toBe(false);
      expect(screen.queryByText(SENT.sentTitle)).toBeNull();
    },
  );

  it('retries with the same request id and the new token, and then succeeds', async () => {
    fetcher.mockImplementationOnce(() => answer({ error: 'error.unexpected' }, 500));
    await resendAfterFailure(await ready());

    expect(sent(1).body.requestId).toBe(sent(0).body.requestId);
    expect(sent(1).body.turnstile).toBe('token-2');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('sends a new request id when an answer was edited after a failure', async () => {
    fetcher.mockImplementationOnce(() => answer({ error: 'error.unexpected' }, 500));

    await resendAfterFailure(await ready(), async (user) => {
      await user.type(messageInput(), ' corrected');
    });

    expect(sent(1).body.requestId).not.toBe(sent(0).body.requestId);
    expect((sent(1).body.answers as Record<string, string>)[messageId ?? '']).toBe(
      `${MESSAGE} corrected`,
    );
  });

  it('keeps the request id when the edit was undone before the retry', async () => {
    fetcher.mockImplementationOnce(() => answer({ error: 'error.unexpected' }, 500));

    await resendAfterFailure(await ready(), async (user) => {
      await user.type(messageInput(), 'x{Backspace}');
    });

    expect(sent(1).body.requestId).toBe(sent(0).body.requestId);
  });

  it('says the form changed when the page is out of date', async () => {
    fetcher.mockImplementation(() => answer({ error: 'contact.stale' }, 409));
    const user = await ready();

    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(SENT['contact.stale']);
  });

  it('shows a network failure and a timeout with their own words', async () => {
    fetcher.mockImplementationOnce(() => Promise.reject(new TypeError('offline')));
    const user = await ready();
    await user.click(submit());
    expect((await screen.findByRole('alert')).textContent).toBe(SENT.network);

    giveToken('token-2');
    fetcher.mockImplementationOnce(() => Promise.reject(new DOMException('slow', 'TimeoutError')));
    await user.click(submit());

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(SENT.timeout);
    });
  });

  it.each([
    ['an answer that is not JSON', () => Promise.resolve(new Response('odd', { status: 502 }))],
    ['an answer of another shape', () => answer({ fine: true }, 200)],
    ['an error code of another service', () => answer({ error: 'asaas.unavailable' }, 502)],
    ['a success status with an error body missing', () => answer({}, 201)],
  ])('treats %s as an unexpected error', async (_name, reply) => {
    fetcher.mockImplementation(reply);
    const user = await ready();

    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(SENT['error.unexpected']);
  });
});

describe('what the page keeps private', () => {
  it('prints nothing, stores nothing and puts nothing in the address', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    fetcher.mockImplementationOnce(() => answer({ error: 'contact.stale' }, 409));
    await resendAfterFailure(await ready());

    const printed = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
    expect(printed).not.toContain(EMAIL);
    expect(printed).not.toContain(MESSAGE);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    expect(window.location.href).not.toContain('ana');
    for (const index of fetcher.mock.calls.keys()) {
      expect(requestOf(fetcher, index).url).not.toContain('ana');
      expect(requestOf(fetcher, index).url).not.toContain('private');
    }
  });
});
