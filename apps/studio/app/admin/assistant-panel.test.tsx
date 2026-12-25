import type { PanelModuleId } from '@marea/apps-kit';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRoutesStub, Outlet } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PanelShell } from './panel-shell.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const stubLayout = (drawer: boolean) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: drawer,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
};

beforeEach(() => {
  stubLayout(false);
});

let counter = 0;

const nextSite = () => {
  counter += 1;
  return `site-${String(counter)}`;
};

type Reply = Response | Error | Promise<Response>;

interface Posted {
  kind: string;
  requestId?: string;
  message?: string;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

const answer = (intent: string, value: number | null, available = true) =>
  json({ intent, available, value });

const refusal = (error: string, status: number, params?: Record<string, number>) =>
  json({ error, params }, status);

function serve(accepted: boolean, ...replies: Reply[]) {
  const queue = [...replies];
  const posts: Posted[] = [];
  const fetcher = vi.fn<typeof fetch>((_url, init) => {
    if (init?.method !== 'POST') return Promise.resolve(json({ accepted }));
    const body = JSON.parse(typeof init.body === 'string' ? init.body : '{}') as Posted;
    posts.push(body);
    if (body.kind === 'accept') return Promise.resolve(json({ accepted: true }));
    const next = queue.shift();
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next ?? json({}, 500));
  });
  vi.stubGlobal('fetch', fetcher);
  return { posts, fetcher };
}

async function show(siteId: string, modules: PanelModuleId[] = ['plans', 'contact', 'mailing']) {
  const Stub = createRoutesStub([
    {
      id: 'root',
      path: '/',
      loader: () => ({ locale: 'en', theme: null }),
      Component: Outlet,
      children: [
        {
          path: 'admin/:siteId/*',
          Component: () => (
            <PanelShell siteId={siteId} name="Shop" modules={modules}>
              <p>content</p>
            </PanelShell>
          ),
        },
      ],
    },
  ]);
  render(<Stub initialEntries={[`/admin/${siteId}`]} />);
  await screen.findByText('content');
  return userEvent.setup();
}

const toggle = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Assistant' });
const input = () => screen.getByLabelText<HTMLTextAreaElement>('Your question');
const sendButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Send' });

type User = Awaited<ReturnType<typeof show>>;

async function askQuestion(user: User, text = 'A question') {
  await user.type(input(), text);
  await user.click(sendButton());
}

async function open(siteId: string, accepted = true, modules?: PanelModuleId[]) {
  const user = await show(siteId, modules);
  await user.click(toggle());
  if (accepted) await screen.findByLabelText('Your question');
  return user;
}

describe('panel assistant: notice', () => {
  it('shows the notice before the first use, moves focus to it and unlocks the chat on accept', async () => {
    const { posts } = serve(false);
    const user = await open(nextSite(), false);

    const accept = await screen.findByRole('button', { name: 'I understand, continue' });
    await waitFor(() => {
      expect(document.activeElement).toBe(accept);
    });
    expect(screen.getByRole('heading', { name: 'Before you use it' })).toBeTruthy();
    expect(screen.getByText(/never numbers, names, e-mails or messages/u)).toBeTruthy();
    expect(screen.queryByLabelText('Your question')).toBeNull();

    await user.click(accept);

    expect(await screen.findByLabelText('Your question')).toBeTruthy();
    expect(posts).toEqual([{ kind: 'accept' }]);
    await waitFor(() => {
      expect(document.activeElement).toBe(input());
    });
  });

  it('shows a translated error when accepting fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve(
          init?.method === 'POST' ? refusal('site.not_found', 404) : json({ accepted: false }),
        ),
      ),
    );
    const user = await open(nextSite(), false);

    await user.click(await screen.findByRole('button', { name: 'I understand, continue' }));

    expect((await screen.findByRole('alert')).textContent).toBe('This site does not exist.');
  });
});

describe('panel assistant: asking', () => {
  it('sends the trimmed request with a fresh id, answers from the catalog and links the screen', async () => {
    const siteId = nextSite();
    const { posts } = serve(true, answer('plans_past_due', 3));
    const user = await open(siteId);

    await user.type(input(), '  How many are late?  ');
    await user.keyboard('{Enter}');

    expect(await screen.findAllByText('Subscribers with a late payment: 3.')).not.toHaveLength(0);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ kind: 'ask', message: 'How many are late?' });
    expect(posts[0]?.requestId).toMatch(/^panel-[0-9a-f-]{36}$/u);
    expect(screen.getByRole('link', { name: 'Open: Subscribers' }).getAttribute('href')).toBe(
      `/admin/${siteId}/assinantes`,
    );
    expect(document.querySelector('[role="status"]')?.textContent).toContain(
      'Subscribers with a late payment: 3.',
    );
    expect(input().value).toBe('');
    await waitFor(() => {
      expect(document.activeElement).toBe(input());
    });
  });

  it.each([
    [answer('plans_monthly', 123_456), 'Monthly revenue from active and late subscribers: R'],
    [answer('mailing_total', 1_234), 'People on your mailing list: 1,234.'],
    [answer('messages_open', null), 'These are your messages.'],
    [answer('mailing_total', null, false), 'This is not available to you'],
    [answer('unknown', null, false), 'I can only answer about the numbers in your panel'],
  ])('writes each answer from the catalog (%#)', async (reply, text) => {
    serve(true, reply);
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText(new RegExp(text, 'u'))).length).toBeGreaterThan(0);
  });

  it('never shows or links anything the answer carries beyond the closed fields', async () => {
    serve(
      true,
      json({
        intent: 'plans_active',
        available: true,
        value: 2,
        text: '<b>x</b>',
        href: 'https://evil.test',
      }),
    );
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText('Something went wrong. Try again.')).length).toBeGreaterThan(
      0,
    );
    expect(document.querySelector('a[href^="https://evil"]')).toBeNull();
    expect(document.body.textContent).not.toContain('<b>x</b>');
  });

  it.each([
    ['assistant.not_understood', 422],
    ['assistant.daily_limit', 429],
    ['ai.quota_reached', 429],
    ['request.rate_limited', 429],
  ])('puts the typed question back after the refusal %s', async (code, status) => {
    serve(true, refusal(code, status));
    const user = await open(nextSite());

    await askQuestion(user, 'How many are late?');

    await waitFor(() => {
      expect(input().value).toBe('How many are late?');
    });
  });

  it('keeps the typed question for after the notice when the server asks for it again', async () => {
    serve(true, refusal('assistant.notice_required', 403));
    const user = await open(nextSite());

    await askQuestion(user, 'How many are late?');
    await user.click(await screen.findByRole('button', { name: 'I understand, continue' }));

    expect((await screen.findByLabelText<HTMLTextAreaElement>('Your question')).value).toBe(
      'How many are late?',
    );
  });

  it.each([
    ['assistant.not_understood', 422, 'I could not understand that.'],
    ['assistant.daily_limit', 429, 'Your team reached the assistant limit for today.'],
    ['ai.quota_reached', 429, 'You have used all your AI credits for today.'],
  ])('translates the refusal %s and keeps the page working', async (code, status, text) => {
    serve(true, refusal(code, status));
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText(new RegExp(text, 'u'))).length).toBeGreaterThan(0);
    expect(input()).toBeTruthy();
  });

  it('says no credit was used when the server refunded it', async () => {
    serve(true, refusal('assistant.not_understood', 422, { refunded: 1 }));
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText(/No credit was used\./u)).length).toBeGreaterThan(0);
  });

  it('asks the notice again when the server says it was not accepted', async () => {
    serve(true, refusal('assistant.notice_required', 403));
    const user = await open(nextSite());

    await askQuestion(user);

    expect(await screen.findByRole('button', { name: 'I understand, continue' })).toBeTruthy();
  });

  it('reuses the request id when the same text is sent again after no answer, and a new one when edited', async () => {
    const { posts } = serve(
      true,
      new Error('offline'),
      new Error('offline'),
      answer('plans_active', 1),
    );
    const user = await open(nextSite());

    await user.type(input(), 'How many are active?');
    await user.click(sendButton());
    await screen.findAllByText('Something went wrong. Try again.');
    expect(input().value).toBe('How many are active?');
    await user.click(sendButton());
    await waitFor(() => {
      expect(posts).toHaveLength(2);
    });
    await screen.findAllByText('Something went wrong. Try again.');
    await user.type(input(), ' today');
    await user.click(sendButton());
    await screen.findAllByText('Active subscribers: 1.');

    expect(posts[1]?.requestId).toBe(posts[0]?.requestId);
    expect(posts[2]?.requestId).not.toBe(posts[0]?.requestId);
    expect(posts[2]?.message).toBe('How many are active? today');
  });

  it('sends the suggestions of the visible modules only', async () => {
    const { posts } = serve(true, answer('mailing_total', 4));
    const user = await open(nextSite(), true, ['mailing']);
    const chips = within(screen.getByRole('list', { name: 'Suggested questions' }));

    expect(chips.getAllByRole('button').map((chip) => chip.textContent)).toEqual([
      'Give me a summary of the panel',
      'How many people are on my list?',
    ]);
    await user.click(chips.getByRole('button', { name: 'How many people are on my list?' }));

    await screen.findAllByText('People on your mailing list: 4.');
    expect(posts[0]).toMatchObject({ message: 'How many people are on my list?' });
    expect(screen.queryByRole('list', { name: 'Suggested questions' })).toBeNull();
  });

  it('does not touch a half typed question when a suggestion is used', async () => {
    const { posts } = serve(true, answer('plans_past_due', 2));
    const user = await open(nextSite());

    await user.type(input(), 'half typed');
    await user.click(screen.getByRole('button', { name: 'How many subscribers are late?' }));

    await screen.findAllByText('Subscribers with a late payment: 2.');
    expect(posts[0]).toMatchObject({ message: 'How many subscribers are late?' });
    expect(input().value).toBe('half typed');
  });

  it('shows the suggestions inside the scrolling area, before the first question only', async () => {
    serve(true, answer('plans_active', 1));
    const user = await open(nextSite());
    const area = document.querySelector('#panel-assistant .overflow-y-auto');

    expect(area?.contains(screen.getByRole('list', { name: 'Suggested questions' }))).toBe(true);
    expect(area?.contains(input())).toBe(false);
    await askQuestion(user);
    await screen.findAllByText('Active subscribers: 1.');

    expect(screen.queryByRole('list', { name: 'Suggested questions' })).toBeNull();
  });

  it('scrolls to the newest entry', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 900,
    });
    try {
      serve(true, answer('plans_active', 1));
      const user = await open(nextSite());
      const area = document.querySelector<HTMLElement>('#panel-assistant .overflow-y-auto');

      await askQuestion(user);
      await screen.findAllByText('Active subscribers: 1.');

      expect(area?.scrollTop).toBe(900);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    }
  });

  it('ignores a second request while one is running', async () => {
    let release!: (reply: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      release = resolve;
    });
    const { posts } = serve(true, pending);
    const user = await open(nextSite());

    await user.type(input(), 'First question');
    await user.click(sendButton());
    await user.type(input(), 'Second');
    await user.click(sendButton());

    expect(posts).toHaveLength(1);
    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    release(answer('plans_active', 1));
    await screen.findAllByText('Active subscribers: 1.');
  });
});

describe('panel assistant: limits as the server counts them', () => {
  it('counts code points, accepts 500 and blocks 501 with a visible message and no request', async () => {
    const { posts } = serve(true, answer('plans_active', 1));
    const user = await open(nextSite());

    fireEvent.change(input(), { target: { value: '😀'.repeat(500) } });
    expect(screen.getByText('500 of 500 characters')).toBeTruthy();
    expect(sendButton().getAttribute('aria-disabled')).toBe('false');

    fireEvent.change(input(), { target: { value: '😀'.repeat(501) } });
    expect(
      screen.getByText('Your question is 501 characters long. The limit is 500.'),
    ).toBeTruthy();
    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
    await user.click(sendButton());
    expect(posts).toHaveLength(0);

    fireEvent.change(input(), { target: { value: 'ab' } });
    expect(screen.getByText('Write at least 3 characters.')).toBeTruthy();
    expect(sendButton().getAttribute('aria-disabled')).toBe('true');
  });

  it('trims spaces before counting', async () => {
    serve(true);
    await open(nextSite());

    fireEvent.change(input(), { target: { value: `   ${'a'.repeat(500)}   ` } });

    expect(screen.getByText('500 of 500 characters')).toBeTruthy();
    expect(sendButton().getAttribute('aria-disabled')).toBe('false');
  });
});

describe('panel assistant: opening a screen from an answer', () => {
  it('closes the drawer and moves focus to the page, so the new screen is not covered', async () => {
    stubLayout(true);
    const siteId = nextSite();
    serve(true, answer('plans_past_due', 3));
    const user = await open(siteId);
    await askQuestion(user);

    await user.click(await screen.findByRole('link', { name: 'Open: Subscribers' }));

    await waitFor(() => {
      expect(screen.queryByLabelText('Your question')).toBeNull();
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(document.querySelector('main'));
    });
  });

  it('keeps the side panel open on wide screens', async () => {
    serve(true, answer('plans_past_due', 3));
    const user = await open(nextSite());
    await askQuestion(user);

    await user.click(await screen.findByRole('link', { name: 'Open: Subscribers' }));

    expect(screen.getByLabelText('Your question')).toBeTruthy();
  });
});

describe('panel assistant: layout and keyboard', () => {
  it('keeps focus inside the panel while the notice loads, so Escape still closes it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => undefined)),
    );
    const user = await show(nextSite());
    await user.click(toggle());

    await waitFor(() => {
      expect(document.activeElement).toBe(document.getElementById('panel-assistant'));
    });
    await user.keyboard('{Escape}');

    expect(document.getElementById('panel-assistant')).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(toggle());
    });
  });

  it('keeps the history in memory while the panel is closed and reopened, and stores nothing', async () => {
    const siteId = nextSite();
    serve(true, answer('plans_active', 1));
    const user = await open(siteId);
    await user.type(input(), 'How many are active?');
    await user.click(sendButton());
    await screen.findAllByText('Active subscribers: 1.');

    await user.click(toggle());
    expect(screen.queryByLabelText('Your question')).toBeNull();
    await user.click(toggle());

    expect((await screen.findAllByText('Active subscribers: 1.')).length).toBeGreaterThan(0);
    expect(screen.getByText('How many are active?')).toBeTruthy();
    expect(document.cookie).toBe('');
  });

  it('closes with Escape or the close button and returns focus to the toggle', async () => {
    serve(true);
    const user = await open(nextSite());
    expect(toggle().getAttribute('aria-expanded')).toBe('true');

    await user.keyboard('{Escape}');

    expect(screen.queryByLabelText('Your question')).toBeNull();
    await waitFor(() => {
      expect(document.activeElement).toBe(toggle());
    });
    await user.click(toggle());
    await user.click(await screen.findByRole('button', { name: 'Close the assistant' }));
    await waitFor(() => {
      expect(document.activeElement).toBe(toggle());
    });
  });

  it('uses no inline styles, labels the panel and keeps focus order equal to the visual order', async () => {
    serve(true);
    await open(nextSite());
    const panel = screen.getByRole('complementary', { name: 'Assistant' });

    expect(panel.querySelectorAll('[style]')).toHaveLength(0);
    const order = [...panel.querySelectorAll<HTMLElement>('button, textarea, a')].map(
      (element) => element.getAttribute('aria-label') ?? (element.id || element.textContent),
    );
    expect(order[0]).toBe('Close the assistant');
    expect(order.at(-2)).toBe('assistant-input');
    expect(order.at(-1)).toBe('Send');
    expect(panel.querySelector('[role="status"]')).toBeTruthy();
  });

  it('does not offer the assistant when no module is on', async () => {
    serve(true);
    await show(nextSite(), []);

    expect(screen.queryByRole('button', { name: 'Assistant' })).toBeNull();
  });
});

const PERSON = {
  id: '01890000-0000-7000-8000-0000000000b1',
  name: 'Ana Souza',
  email: 'ana@x.test',
};

const prepared = (intent: string, card: object) =>
  json({ intent, available: true, value: null, prepared: card });

const actionForm = () => document.querySelector<HTMLFormElement>('form[action$="/acao"]');

const hidden = (form: HTMLFormElement | null) =>
  Object.fromEntries(
    [...(form?.querySelectorAll<HTMLInputElement>('input[type="hidden"]') ?? [])].map((field) => [
      field.name,
      field.value,
    ]),
  );

describe('panel assistant: prepared actions', () => {
  it('shows the card of the existing action, filled in, and posts nothing until the click', async () => {
    const siteId = nextSite();
    const { posts, fetcher } = serve(
      true,
      prepared('action_extra_days', { kind: 'extra_days', person: PERSON, from: '2026-03-01' }),
    );
    const user = await open(siteId);

    await askQuestion(user, 'Give Ana extra days');

    expect(await screen.findAllByText(/Ready for Ana Souza · ana@x\.test/u)).not.toHaveLength(0);
    expect(screen.getAllByText(/The days count from Mar 1, 2026\./u)).not.toHaveLength(0);
    const form = actionForm();
    expect(form?.getAttribute('method')).toBe('post');
    expect(form?.getAttribute('action')).toBe(`/admin/${siteId}/acao`);
    expect(hidden(form)).toEqual({
      back: 'assinantes',
      action: 'extra_days',
      subscriberId: PERSON.id,
      from: '2026-03-01',
    });
    expect(screen.getByRole('button', { name: 'Give more days' })).toBeTruthy();
    expect(posts).toHaveLength(1);
    expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  });

  it('asks for the confirmation tick before a cancellation can be sent', async () => {
    serve(true, prepared('action_cancel', { kind: 'cancel', person: PERSON }));
    const user = await open(nextSite());

    await askQuestion(user);

    await screen.findAllByText(/Ready to cancel the subscription of Ana Souza/u);
    const tick = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'I confirm the cancellation.',
    });
    expect(tick.required).toBe(true);
    expect(hidden(actionForm())).toMatchObject({ action: 'cancel', subscriberId: PERSON.id });
  });

  it('fills charge again and change plan with the server values', async () => {
    serve(
      true,
      prepared('action_charge_again', {
        kind: 'charge_again',
        person: PERSON,
        paymentId: 'pay_1',
        amountMinor: 4990,
        dueDate: '2026-03-01',
      }),
      prepared('action_change_plan', {
        kind: 'change_plan',
        person: PERSON,
        choices: [{ planId: 'basic00001', name: 'Basic', cycle: 'month' }],
      }),
    );
    const user = await open(nextSite());

    await askQuestion(user, 'Charge Ana again');
    await screen.findAllByText(/overdue charge of/u);
    expect(hidden(actionForm())).toEqual({
      back: 'cobrancas',
      action: 'charge_again',
      paymentId: 'pay_1',
    });
    await askQuestion(user, 'Change the plan of Ana');

    const select = await screen.findByRole('combobox');
    expect(select).toHaveProperty('value', 'basic00001|month');
  });

  it('lets the person pick one of several matches and asks the server to prepare that one', async () => {
    const other = { ...PERSON, id: '01890000-0000-7000-8000-0000000000b2', name: 'Ana Lima' };
    const { posts } = serve(
      true,
      prepared('action_cancel', { kind: 'choose', people: [PERSON, other] }),
      prepared('action_cancel', { kind: 'cancel', person: other }),
    );
    const user = await open(nextSite());

    await askQuestion(user);
    await user.click(await screen.findByRole('button', { name: /Ana Lima · ana@x\.test/u }));

    await screen.findAllByText(/Ready to cancel the subscription of Ana Lima/u);
    expect(posts[1]).toEqual({ kind: 'prepare', intent: 'action_cancel', subscriberId: other.id });
    expect(hidden(actionForm())).toMatchObject({ subscriberId: other.id });
  });

  it('keeps the request id of an unanswered question when a prepare request fails', async () => {
    const other = { ...PERSON, id: '01890000-0000-7000-8000-0000000000b2', name: 'Ana Lima' };
    const { posts } = serve(
      true,
      prepared('action_cancel', { kind: 'choose', people: [PERSON, other] }),
      refusal('ai.busy', 409),
      refusal('site.not_found', 404),
      answer('plans_active', 2),
    );
    const user = await open(nextSite());

    await askQuestion(user, 'Cancel Ana');
    const choice = await screen.findByRole('button', { name: /Ana Lima/u });
    await user.type(input(), 'How many are active?');
    await user.click(sendButton());
    await waitFor(() => {
      expect(posts).toHaveLength(2);
      expect(input().value).toBe('How many are active?');
    });
    await user.click(choice);
    await waitFor(() => {
      expect(posts).toHaveLength(3);
      expect(sendButton().getAttribute('aria-disabled')).not.toBe('true');
    });
    await user.click(sendButton());

    await waitFor(() => {
      expect(posts).toHaveLength(4);
    });
    expect(posts.map(({ kind }) => kind)).toEqual(['ask', 'ask', 'prepare', 'ask']);
    expect(posts[1]?.requestId).toBeDefined();
    expect(posts[3]?.requestId).toBe(posts[1]?.requestId);
  });

  it.each([
    [{ kind: 'missing' }, 'I did not find any subscriber with that name.'],
    [{ kind: 'crowded' }, 'Too many subscribers match that name'],
    [{ kind: 'forbidden' }, 'Your role does not allow changing subscriptions.'],
    [{ kind: 'missing', searched: 1000 }, 'among the 1,000 newest subscribers'],
    [{ kind: 'nothing', person: PERSON }, 'this action is not possible right now.'],
  ])('shows only text, with no form, for %j', async (card, text) => {
    serve(true, prepared('action_cancel', card));
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText(new RegExp(text, 'u'))).length).toBeGreaterThan(0);
    expect(actionForm()).toBeNull();
  });

  it('rejects a prepared card with a field outside the closed shape', async () => {
    serve(
      true,
      prepared('action_cancel', { kind: 'cancel', person: PERSON, confirm: true, href: 'x' }),
    );
    const user = await open(nextSite());

    await askQuestion(user);

    expect((await screen.findAllByText('Something went wrong. Try again.')).length).toBeGreaterThan(
      0,
    );
    expect(actionForm()).toBeNull();
  });
});
