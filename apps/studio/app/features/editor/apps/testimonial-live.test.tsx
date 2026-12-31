import { contactSend, testimonialFormText, testimonialSend } from '@marea/i18n/site';
import { consentVersion, LIMITS, siteSchema, TESTIMONIAL_ERRORS, type Site } from '@marea/schema';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { site } from '../render-editor.tsx';
import { createSection } from '../../../lib/sections.ts';
import * as visit from '../shared/visitor-frame.ts';

const {
  answerWith,
  expectAlert,
  expectNoLiveForm,
  FRAME,
  giveToken,
  renderOnPage,
  requestOf,
  startVisit,
  stubFetch,
} = visit;

const SECTION = 'testimsec01';
const EN = { ...contactSend.messages.en, ...testimonialSend.messages.en };
const PT = testimonialSend.messages['pt-BR'];

const section = createSection('testimonials', SECTION, 'en');

const withApp = (enabled = true, hide: object = {}): Site =>
  siteSchema.parse({
    ...site,
    sections: [...site.sections, { ...section, hide }],
    apps: { testimonial_requests: { enabled, config: { sectionId: SECTION } } },
  });

const page = (target: Site = withApp(), lang: Site['i18n']['main'] = 'en', frame = FRAME) =>
  renderOnPage(target, lang, frame);

const author = () => screen.getByLabelText<HTMLInputElement>(/^Your name/u);
const role = () => screen.getByLabelText<HTMLInputElement>(/^Role or company/u);
const words = () => screen.getByLabelText<HTMLTextAreaElement>(/^Your testimonial/u);
const choice = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const submit = () => screen.getByRole<HTMLButtonElement>('button', { name: EN.button });
const fetcher = stubFetch();

type User = ReturnType<typeof userEvent.setup>;

async function fill(user: User, show: string | null = EN.showName) {
  await user.type(author(), 'Ana Núñez 😀');
  await user.type(role(), 'Owner');
  await user.type(words(), 'Great service');
  if (show) await user.click(choice(show));
}

async function ready(show: string | null = EN.showName) {
  return startVisit(
    () => page(),
    () => {
      act(() => {
        author().focus();
      });
    },
    (user) => fill(user, show),
  );
}

describe('testimonial form on a published page', () => {
  it('draws the fields in reading order with no choice picked', () => {
    page();

    const order = [author(), role(), words(), choice(EN.showName), choice(EN.hideName), submit()];
    for (let index = 1; index < order.length; index += 1) {
      const before = order[index - 1];
      const after = order[index];
      expect(before && after && before.compareDocumentPosition(after)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }
    expect(choice(EN.showName).checked || choice(EN.hideName).checked).toBe(false);
    expect(screen.getByText(EN.note)).toBeTruthy();
  });

  it.each([
    ['there is no check frame on the page', () => renderOnPage(withApp(), 'en', null)],
    ['the app is off', () => page(withApp(false))],
    ['the items are hidden', () => page(withApp(true, { itens: true }))],
  ])('draws no live form when %s', (_name, draw) => {
    draw();

    expectNoLiveForm();
  });
});

async function submitted() {
  const user = await ready();
  await user.click(submit());
  return requestOf(fetcher);
}

describe('sending a testimonial', () => {
  it('posts the cleaned words, the choice and the version of the question as text/plain', async () => {
    const { url, init, body } = await submitted();
    expect(url).toBe(new URL('/api/depoimento/enviar', FRAME).href);
    expect(init?.credentials).toBe('omit');
    expect(new Headers(init?.headers).get('content-type')).toBe('text/plain;charset=UTF-8');
    expect(body).toEqual({
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/u) as string,
      form: consentVersion(testimonialFormText('en')),
      lang: 'en',
      author: 'Ana Núñez 😀',
      role: 'Owner',
      text: 'Great service',
      showName: true,
      turnstile: 'token-1',
    });
    expect(await screen.findByText(EN.sentTitle)).toBeTruthy();
  });

  it('sends the choice of staying anonymous', async () => {
    const user = await ready(EN.hideName);

    await user.click(submit());

    expect(requestOf(fetcher).body.showName).toBe(false);
  });

  it('sends the trimmed words that it checked, not what was typed', async () => {
    const user = userEvent.setup();
    page();
    act(() => {
      author().focus();
    });
    giveToken('token-1');
    await user.type(author(), '   Ana   ');
    await user.type(words(), '  Great service{Enter}{Enter}  ');
    await user.click(choice(EN.showName));

    await user.click(submit());

    expect(requestOf(fetcher).body).toMatchObject({
      author: 'Ana',
      role: '',
      text: 'Great service',
    });
  });

  it('posts the question of the language of the page, not the editor one', async () => {
    const user = userEvent.setup();
    page(withApp(), 'pt-BR');
    act(() => {
      screen.getByLabelText<HTMLInputElement>(/^Seu nome/u).focus();
    });
    giveToken();
    await user.type(screen.getByLabelText(/^Seu nome/u), 'Ana');
    await user.type(screen.getByLabelText(/^Seu depoimento/u), 'Ótimo');
    await user.click(screen.getByRole('radio', { name: PT.hideName }));

    await user.click(screen.getByRole('button', { name: PT.button }));

    const { body } = requestOf(fetcher);
    expect(body).toMatchObject({
      lang: 'pt-BR',
      form: consentVersion(testimonialFormText('pt-BR')),
    });
  });

  it('refuses a missing choice and puts the focus on the first radio, without calling the service', async () => {
    const user = await ready(null);

    await user.click(submit());

    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getByText(EN.permissionMissing)).toBeTruthy();
    expect(document.activeElement).toBe(choice(EN.showName));
  });

  it('refuses an empty name, then an empty text, in reading order', async () => {
    const user = userEvent.setup();
    page();
    act(() => {
      author().focus();
    });
    giveToken();
    await user.click(choice(EN.showName));

    await user.click(submit());

    expect(screen.getByText(EN.nameMissing)).toBeTruthy();
    expect(screen.getByText(EN.textMissing)).toBeTruthy();
    expect(document.activeElement).toBe(author());
    expect(author().getAttribute('aria-invalid')).toBe('true');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('says how many characters fit when a field is too long, with the same limits as the server', async () => {
    const user = userEvent.setup();
    page();
    act(() => {
      author().focus();
    });
    giveToken();
    await user.type(author(), 'Ana');
    await user.click(choice(EN.showName));
    await user.click(words());
    await user.paste('a'.repeat(LIMITS.text + 1));

    await user.click(submit());

    expect(screen.getByText(`Use at most ${String(LIMITS.text)} characters.`)).toBeTruthy();
    expect(document.activeElement).toBe(words());
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('keeps the button off until the visitor check gives a token', async () => {
    page();
    act(() => {
      author().focus();
    });

    expect(submit().disabled).toBe(true);
    giveToken();
    await waitFor(() => {
      expect(submit().disabled).toBe(false);
    });
  });

  it('hides the form after success, moves the focus to the confirmation and takes another one', async () => {
    const user = await ready();
    await user.click(submit());

    const confirmation = (await screen.findByText(EN.sentTitle)).parentElement;
    await waitFor(() => {
      expect(document.activeElement).toBe(confirmation);
    });
    expect(document.querySelector('form')?.hidden).toBe(true);
    await user.click(screen.getByRole('button', { name: EN.another }));

    expect(author().value).toBe('');
    expect(choice(EN.showName).checked).toBe(false);
    expect(document.activeElement).toBe(author());
  });

  it('keeps the request id for a retry of the same words and takes a new one for edited words', async () => {
    fetcher.mockImplementationOnce(() => answerWith({ error: 'error.unexpected' }, 500));
    fetcher.mockImplementationOnce(() => answerWith({ error: 'error.unexpected' }, 500));
    const user = await ready();
    await user.click(submit());
    await screen.findByRole('alert');
    giveToken('token-2');
    await user.click(submit());
    await screen.findByRole('alert');
    giveToken('token-3');
    await user.type(words(), ' and more');

    await user.click(submit());

    const ids = [0, 1, 2].map((call) => requestOf(fetcher, call).body.requestId);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it.each(TESTIMONIAL_ERRORS.filter((code) => code !== 'request.invalid'))(
    'says %s with the words of the catalog and moves the focus to the message',
    async (code) => {
      fetcher.mockImplementationOnce(() => answerWith({ error: code }, 409));
      const user = await ready();

      await user.click(submit());

      const text = (EN as Record<string, string>)[code];
      await expectAlert(text);
    },
  );
});
