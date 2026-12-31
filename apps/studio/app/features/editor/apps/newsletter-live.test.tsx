import { contactSend, newsletterSend } from '@marea/i18n/site';
import { consentVersion, NEWSLETTER_ERRORS, siteSchema, type Site } from '@marea/schema';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createSection } from '../../../lib/sections.ts';
import { site } from '../render-editor.tsx';
import {
  answerWith,
  expectAlert,
  expectNoLiveForm,
  FRAME,
  giveToken,
  renderOnPage,
  requestOf,
  startVisit,
  type VisitUser as User,
  stubFetch,
} from '../shared/visitor-frame.ts';

const SECTION = 'newslettr01';
const EMAIL = 'ana.private@example.test';

const newsletter = createSection('newsletter', SECTION, 'en');
if (newsletter.type !== 'newsletter') throw new Error('fixture');

const CONSENT = newsletter.content.consent;

const withApp = (enabled = true, section = newsletter): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, section],
    apps: { mailing_list: { enabled, config: { sectionId: SECTION } } },
  });

const page = (
  target: Site = withApp(),
  lang: Site['i18n']['main'] = 'en',
  frame: string | null = FRAME,
) => renderOnPage(target, lang, frame);

const emailInput = () => screen.getByLabelText<HTMLInputElement>(/^E-mail/u);
const consentBox = () => screen.getByLabelText<HTMLInputElement>(CONSENT);
const submit = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: newsletter.content.button });

const EN = { ...contactSend.messages.en, ...newsletterSend.messages.en };

const engage = () => {
  act(() => {
    emailInput().focus();
  });
};

const answer = answerWith;

const fetcher = stubFetch();

async function fill(user: User, email = EMAIL, agree = true) {
  await user.type(emailInput(), email);
  if (agree) await user.click(consentBox());
}

async function ready(target: Site = withApp()) {
  return startVisit(
    () => page(target),
    engage,
    (user) => fill(user),
  );
}

describe('mailing list form on a published page', () => {
  it('draws an e-mail field, the consent box with the text of the owner and a submit button', () => {
    page();

    expect(emailInput().disabled).toBe(false);
    expect(consentBox().checked).toBe(false);
    expect(screen.getByLabelText(CONSENT)).toBe(consentBox());
    expect(submit().type).toBe('submit');
    expect(screen.queryByText(EN.sentTitle)).toBeNull();
  });

  it.each([
    ['there is no check frame on the page', () => page(withApp(), 'en', null)],
    ['the app is off', () => page(withApp(false))],
    [
      'the form part is hidden',
      () => page(withApp(true, { ...newsletter, hide: { ...newsletter.hide, itens: true } })),
    ],
  ])('draws no live form when %s', (_name, draw) => {
    draw();

    expectNoLiveForm();
  });

  it('shows a still preview with disabled controls in the editor, without a form', () => {
    page(withApp(), 'en', null);

    expect(document.querySelector('form')).toBeNull();
    expect(document.querySelector('fieldset')?.disabled).toBe(true);
  });

  it('keeps the button off until the visitor check gives a token', async () => {
    page();
    engage();

    expect(submit().disabled).toBe(true);
    giveToken('token-1');
    await screen.findByRole('button', { name: newsletter.content.button });
    expect(submit().disabled).toBe(false);
  });

  it('shows the consent text as text and not as markup', () => {
    const risky = '<b>bold</b> & "quotes" 😀';
    page(withApp(true, { ...newsletter, content: { ...newsletter.content, consent: risky } }));

    expect(screen.getByLabelText<HTMLInputElement>(risky).type).toBe('checkbox');
    expect(document.querySelector('label b')).toBeNull();
  });
});

async function submitted() {
  const user = await ready();
  await user.click(submit());
  return requestOf(fetcher);
}

describe('signing up', () => {
  it('posts the e-mail, the consent and the version of the text as text/plain without credentials', async () => {
    const { url, init, body } = await submitted();
    expect(url).toBe(new URL('/api/lista/entrar', FRAME).href);
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('omit');
    expect(new Headers(init?.headers).get('content-type')).toBe('text/plain;charset=UTF-8');
    expect(body).toEqual({
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/u) as string,
      form: consentVersion(CONSENT),
      lang: 'en',
      email: EMAIL,
      consent: true,
      turnstile: 'token-1',
    });
    expect(await screen.findByText(EN.sentTitle)).toBeTruthy();
  });

  it('refuses an e-mail that is not valid without calling the service and puts the focus on it', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await fill(user, 'not-an-email');

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getByText(EN.invalidEmail)).toBeTruthy();
    expect(document.activeElement).toBe(emailInput());
    expect(emailInput().getAttribute('aria-invalid')).toBe('true');
  });

  it('refuses a sign-up without the consent box and puts the focus on it', async () => {
    const user = userEvent.setup();
    page();
    engage();
    giveToken();
    await fill(user, EMAIL, false);

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getByText(EN.consentMissing)).toBeTruthy();
    expect(document.activeElement).toBe(consentBox());
  });

  it('sends nothing twice while the first request is still open', async () => {
    const gate: { finish?: (response: Response) => void } = {};
    fetcher.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          gate.finish = resolve;
        }),
    );
    const user = await ready();

    await user.click(submit());
    await user.click(submit());
    gate.finish?.(new Response(JSON.stringify({ ok: true }), { status: 201 }));

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(EN.sentTitle)).toBeTruthy();
  });

  it('hides the form after success, moves the focus to the confirmation and signs up another e-mail', async () => {
    const user = await ready();
    await user.click(submit());

    const title = await screen.findByText(EN.sentTitle);
    await waitFor(() => {
      expect(document.activeElement).toBe(title.parentElement);
    });
    expect(document.querySelector('form')?.hidden).toBe(true);

    await user.click(screen.getByRole('button', { name: EN.another }));

    expect(document.querySelector('form')?.hidden).toBe(false);
    expect(emailInput().value).toBe('');
    expect(consentBox().checked).toBe(false);
    expect(document.activeElement).toBe(emailInput());
  });

  it('uses a new request id for the next sign-up after a success', async () => {
    const user = await ready();
    await user.click(submit());
    await screen.findByText(EN.sentTitle);
    await user.click(screen.getByRole('button', { name: EN.another }));
    giveToken('token-2');
    await fill(user, 'bob@example.test');

    await user.click(submit());

    expect(requestOf(fetcher, 1).body.requestId).not.toBe(requestOf(fetcher, 0).body.requestId);
    expect(requestOf(fetcher, 1).body.turnstile).toBe('token-2');
  });
});

async function failThenRetry(edit?: (user: User) => Promise<unknown>) {
  fetcher.mockImplementationOnce(() => answer({ error: 'error.unexpected' }, 500));
  const user = await ready();
  await user.click(submit());
  await screen.findByRole('alert');
  await edit?.(user);
  giveToken('token-2');
  await user.click(submit());
}

async function submitFailing(code: string) {
  const user = await ready();
  fetcher.mockImplementation(() => answer({ error: code }, 409));
  await user.click(submit());
  return user;
}

describe('when the sign-up fails', () => {
  it.each([...NEWSLETTER_ERRORS])(
    'says what went wrong for %s in the language of the page',
    async (code) => {
      await submitFailing(code);

      await expectAlert(EN[code]);
    },
  );

  it('keeps what was typed and uses the same request id to try again', async () => {
    await failThenRetry();

    expect(emailInput().value).toBe(EMAIL);
    expect(requestOf(fetcher, 1).body.requestId).toBe(requestOf(fetcher, 0).body.requestId);
    expect(requestOf(fetcher, 1).body.turnstile).toBe('token-2');
  });

  it('uses a new request id when the visitor edited the e-mail after a failure', async () => {
    await failThenRetry((user) => user.type(emailInput(), 'x'));

    expect(requestOf(fetcher, 1).body.requestId).not.toBe(requestOf(fetcher, 0).body.requestId);
    expect(requestOf(fetcher, 1).body.email).toBe(`${EMAIL}x`);
  });

  it('says the network failed when the request cannot be made', async () => {
    fetcher.mockImplementation(() => Promise.reject(new Error('offline')));
    const user = await ready();

    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(EN.network);
  });

  it('says the answer was not understood for a body that is not one of ours', async () => {
    fetcher.mockImplementation(() => answer({ surprise: 1 }, 200));
    const user = await ready();

    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(EN['error.unexpected']);
  });
});

describe('in another language', () => {
  it('speaks the language of the page for the labels and the errors', async () => {
    const JA = { ...contactSend.messages.ja, ...newsletterSend.messages.ja };
    const user = userEvent.setup();
    page(withApp(), 'ja');
    act(() => {
      screen.getByLabelText<HTMLInputElement>(new RegExp(`^${JA.emailLabel}`, 'u')).focus();
    });
    giveToken();
    await user.click(screen.getByRole('button', { name: newsletter.content.button }));

    expect(screen.getByText(JA.invalidEmail)).toBeTruthy();
    expect(screen.getByText(JA.consentMissing)).toBeTruthy();
  });
});
