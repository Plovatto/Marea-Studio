import { renderSite, SubscribeFrame } from '@marea/blocks';
import { siteSchema, type PlansConfig, type Site } from '@marea/schema';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { site } from './render-editor.tsx';

const SITE_ID = '0189aaaa-0000-7000-8000-0000000000c1';
const STUDIO = 'https://marea-studio.plovatto.dev';
const FRAME = `${STUDIO}/verificar/${SITE_ID}`;
const CPF = '52998224725';

const plan = (id: string, price: unknown, period = 'month') => ({
  id,
  name: `Plano ${id}`,
  price,
  period,
  features: [],
  highlighted: false,
  button: { text: `Assinar ${id}` },
});

const brl = (amount: number) => ({ type: 'amount', amount_minor: amount, currency: 'BRL' });

const config = (patch: Partial<PlansConfig> = {}): PlansConfig => ({
  sectionId: 'pricing0001',
  billing: { cycle: 'mensal', annualDiscount: 0 },
  trial: { on: false },
  rules: { reminder: true, selfCancel: true, planChange: true },
  ...patch,
});

const plans = (patch: Partial<PlansConfig> = {}, extra: Partial<Site['apps']> = {}): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section) =>
      section.type === 'pricing'
        ? {
            ...section,
            items: [
              plan('basic00001', brl(4900)),
              plan('onrequest1', { type: 'on_request' }, 'once'),
            ],
          }
        : section,
    ),
    apps: { plans: { enabled: true, config: config(patch) }, ...extra },
  });

const page = (target: Site, lang: Site['i18n']['main'] = 'pt-BR', frame: string | null = FRAME) =>
  render(
    <SubscribeFrame value={frame ?? undefined}>
      {renderSite(target, lang, undefined, undefined, false)}
    </SubscribeFrame>,
  );

const planButton = () => screen.getByRole('button', { name: 'Assinar basic00001' });
const dialog = () => screen.getByRole('dialog');
const submit = () => within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Assinar' });

const frameWindow = () => {
  const found = document.querySelector('iframe');
  if (!found?.contentWindow) throw new Error('no check frame');
  return found.contentWindow;
};

const fromFrame = (data: unknown) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', { data, origin: STUDIO, source: frameWindow() }),
    );
  });
};

const giveToken = (token = 'token-1') => {
  fromFrame({ type: 'marea.check', token, siteId: SITE_ID });
};

const answer = (body: unknown, status = 201) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const fetcher = vi.fn<typeof fetch>();

async function fill(user: ReturnType<typeof userEvent.setup>, documentNumber = CPF) {
  await user.type(within(dialog()).getByLabelText('Nome completo'), '  Ana Souza ');
  await user.type(within(dialog()).getByLabelText('E-mail'), 'ana@example.test');
  await user.type(within(dialog()).getByLabelText('CPF ou CNPJ'), documentNumber);
}

async function open(target: Site = plans(), lang: Site['i18n']['main'] = 'pt-BR') {
  const user = userEvent.setup();
  page(target, lang);
  await user.click(planButton());
  return user;
}

const sent = () => {
  const [url, init] = fetcher.mock.calls[0] ?? [];
  return {
    url: url instanceof URL ? url.href : '',
    init,
    body: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>,
  };
};

beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.style.overflow = '';
  localStorage.clear();
});

describe('plan button on a published page', () => {
  it('opens a labelled dialog and puts the focus in the first field', async () => {
    await open();

    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Assinar Plano basic00001' })).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog()).getByLabelText('Nome completo'));
  });

  it.each([
    ['there is no check frame on the page', () => page(plans(), 'pt-BR', null)],
    ['the app is off', () => page({ ...plans(), apps: {} })],
    [
      'the app is switched off',
      () =>
        page(
          siteSchema.parse({ ...plans(), apps: { plans: { enabled: false, config: config() } } }),
        ),
    ],
  ])('keeps the normal link when %s', (_name, draw) => {
    draw();

    expect(screen.getByRole('link', { name: 'Assinar basic00001' }).getAttribute('href')).toMatch(
      /^#/u,
    );
    expect(screen.queryByRole('button', { name: 'Assinar basic00001' })).toBeNull();
  });

  it('keeps the normal link on a plan on request', () => {
    page(plans());

    expect(screen.getByRole('link', { name: 'Assinar onrequest1' })).toBeTruthy();
  });

  it('closes with Escape, gives the focus back and unlocks the page', async () => {
    const user = await open();

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.querySelector('.mb-site')?.hasAttribute('inert')).toBe(true);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(planButton());
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.querySelector('.mb-site')?.hasAttribute('inert')).toBe(false);
  });

  it('closes with the close button and by clicking the backdrop', async () => {
    const user = await open();
    await user.click(within(dialog()).getByRole('button', { name: 'Fechar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(planButton());
    await user.pointer({
      keys: '[MouseLeft]',
      target: dialog().parentElement ?? document.body,
    });

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('what the dialog asks and shows', () => {
  it('asks for name, e-mail and document with the right input hints', async () => {
    await open();
    const name = within(dialog()).getByLabelText<HTMLInputElement>('Nome completo');
    const email = within(dialog()).getByLabelText<HTMLInputElement>('E-mail');
    const documentField = within(dialog()).getByLabelText<HTMLInputElement>('CPF ou CNPJ');

    expect(name.autocomplete).toBe('name');
    expect(email.type).toBe('email');
    expect(email.autocomplete).toBe('email');
    expect(documentField.autocomplete).toBe('off');
    expect(documentField.inputMode).toBe('numeric');
    expect(documentField.maxLength).toBe(-1);
    expect(documentField.getAttribute('aria-describedby')).toBeTruthy();
    expect(within(dialog()).getByText('Só números. Usado para emitir a cobrança.')).toBeTruthy();
  });

  it('shows the price, with no cycle choice when the plan is only monthly', async () => {
    await open();

    expect(within(dialog()).getByText(/^Mensal · R\$\s?49\/mês$/u)).toBeTruthy();
    expect(within(dialog()).queryByRole('radio')).toBeNull();
  });

  it('offers monthly and yearly with the discount when the app bills both', async () => {
    const user = await open(plans({ billing: { cycle: 'ambos', annualDiscount: 20 } }));
    const radios = within(dialog()).getAllByRole<HTMLInputElement>('radio');

    expect(radios.map((radio) => radio.value)).toEqual(['month', 'year']);
    expect(radios[0]?.checked).toBe(true);
    expect(within(dialog()).getByText(/Anual · R\$\s?470,40\/ano · economize 20%/u)).toBeTruthy();
    await user.click(radios[1] ?? planButton());

    expect(radios[1]?.checked).toBe(true);
  });

  it('shows only the yearly price when the app bills yearly', async () => {
    await open(plans({ billing: { cycle: 'anual', annualDiscount: 0 } }));

    expect(within(dialog()).queryByRole('radio')).toBeNull();
    expect(within(dialog()).getByText(/^Anual · R\$\s?588\/ano$/u)).toBeTruthy();
  });

  it('shows the free days when the trial is on', async () => {
    await open(plans({ trial: { on: true, days: 14, askCard: false } }));

    expect(within(dialog()).getByText('14 dias grátis')).toBeTruthy();
  });

  it('says what is collected and why, with no privacy link by default', async () => {
    await open();

    expect(
      within(dialog()).getByText(/só para criar a assinatura e enviar a cobrança/u),
    ).toBeTruthy();
    expect(within(dialog()).queryByRole('link')).toBeNull();
  });

  it('links the privacy policy of the cookie notice app, opening a new tab', async () => {
    await open(
      plans(
        {},
        {
          cookie_notice: {
            enabled: true,
            config: { position: 'bar', privacyUrl: 'https://example.test/privacidade' },
          },
        },
      ),
    );
    const link = within(dialog()).getByRole<HTMLAnchorElement>('link', {
      name: 'Política de privacidade',
    });

    expect(link.href).toBe('https://example.test/privacidade');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
  });

  it('ignores the privacy address of a cookie notice that is off or has none', async () => {
    await open(
      plans(
        {},
        {
          cookie_notice: {
            enabled: false,
            config: { position: 'bar', privacyUrl: 'https://example.test/privacidade' },
          },
        },
      ),
    );

    expect(within(dialog()).queryByRole('link')).toBeNull();
  });

  it('uses the language of the page and the translated plan name', async () => {
    await open(plans(), 'en');

    expect(screen.getByRole('dialog', { name: 'Subscribe to Plano basic00001' })).toBeTruthy();
    expect(within(dialog()).getByLabelText('Full name')).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: 'Subscribe' })).toBeTruthy();
    expect(within(dialog()).getByText(/^Monthly · R\$\s?49\/mo$/u)).toBeTruthy();
  });
});

describe('with the coupon app on', () => {
  const coupon = {
    coupon: { enabled: true, config: { percent: 10, code: 'WELCOME10', trigger: 'delay' } },
  } as const;

  it('keeps the coupon for after the dialog and keeps the focus in the dialog', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    page(plans({}, coupon));
    fireEvent.click(planButton());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });

    expect(screen.queryByRole('dialog', { name: /desconto/u })).toBeNull();
    expect(Object.keys(localStorage).filter((key) => key.includes('coupon'))).toEqual([]);
    expect(dialog().contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByRole('dialog', { name: 'Assinar Plano basic00001' })).toBeNull();
    expect(screen.getByRole('dialog', { name: /desconto/u })).toBeTruthy();
    expect(Object.keys(localStorage).filter((key) => key.includes('coupon'))).toHaveLength(1);
  });
});

describe('typing and pasting the document', () => {
  it.each([
    ['a formatted CNPJ', '11.222.333/0001-81', '11222333000181'],
    ['a formatted CPF with a leading space', ' 529.982.247-25', CPF],
    ['a CPF with letters and dashes', 'CPF 529-982-247-25', CPF],
    ['more digits than a CNPJ', '112223330001819999', '11222333000181'],
  ])('keeps only the digits of %s', async (_name, pasted, digits) => {
    const user = await open();
    await user.click(within(dialog()).getByLabelText('CPF ou CNPJ'));
    await user.paste(pasted);

    expect(within(dialog()).getByLabelText<HTMLInputElement>('CPF ou CNPJ').value).toBe(digits);
  });
});

describe('keyboard inside the dialog', () => {
  it('keeps Tab and Shift+Tab inside the dialog', async () => {
    const user = await open();
    giveToken();
    const close = within(dialog()).getByRole('button', { name: 'Fechar' });
    submit().focus();
    await user.tab();

    expect(document.activeElement).toBe(close);
    await user.tab({ shift: true });

    expect(document.activeElement).toBe(submit());
    await user.tab({ shift: true });

    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it('keeps Tab inside the dialog from the dialog itself', async () => {
    const user = await open();
    dialog().focus();
    await user.tab({ shift: true });

    expect(dialog().contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
  });
});

describe('the security check in the dialog', () => {
  it('keeps the button off until the frame gives a token', async () => {
    await open();

    expect(submit().disabled).toBe(true);
    expect(within(dialog()).getByText('Fazendo a verificação de segurança…')).toBeTruthy();
    giveToken();

    expect(submit().disabled).toBe(false);
    expect(within(dialog()).queryByText('Fazendo a verificação de segurança…')).toBeNull();
  });

  it('puts a sandboxed frame of the studio inside the dialog', async () => {
    await open();
    const iframe = dialog().querySelector('iframe');

    expect(iframe?.src.startsWith(FRAME)).toBe(true);
    expect(iframe?.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
  });

  it('says so when the token expires and waits for a new one', async () => {
    await open();
    giveToken();
    fromFrame({ type: 'marea.check.reset' });

    expect(submit().disabled).toBe(true);
    expect(
      within(dialog()).getByText('A verificação de segurança expirou. Estamos fazendo outra.'),
    ).toBeTruthy();
    giveToken('token-2');

    expect(submit().disabled).toBe(false);
  });

  it('shows a failed check and tries again on request', async () => {
    const user = await open();
    fromFrame({ type: 'marea.check.error', code: 'failed' });

    expect(
      within(dialog()).getByText('Não foi possível fazer a verificação de segurança.'),
    ).toBeTruthy();
    expect(submit().disabled).toBe(true);
    const before = document.querySelector('iframe');
    await user.click(within(dialog()).getByRole('button', { name: 'Tentar de novo' }));
    const after = document.querySelector('iframe');

    expect(within(dialog()).queryByRole('button', { name: 'Tentar de novo' })).toBeNull();
    expect(within(dialog()).getByText('Fazendo a verificação de segurança…')).toBeTruthy();
    expect(after).not.toBeNull();
    expect(after).not.toBe(before);
    expect(before?.isConnected).toBe(false);
    expect(document.querySelectorAll('iframe')).toHaveLength(1);
    giveToken('token-after-retry');

    expect(submit().disabled).toBe(false);
  });

  it('gives up on a frame that never answers, and still takes a late token', () => {
    vi.useFakeTimers();
    page(plans());
    fireEvent.click(planButton());

    expect(within(dialog()).getByText('Fazendo a verificação de segurança…')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(19_000);
    });

    expect(
      within(dialog()).queryByText('Não foi possível fazer a verificação de segurança.'),
    ).toBeNull();
    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    expect(
      within(dialog()).getByText('Não foi possível fazer a verificação de segurança.'),
    ).toBeTruthy();
    expect(within(dialog()).getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    giveToken('late');

    expect(submit().disabled).toBe(false);
    vi.useRealTimers();
  });

  it('ignores a message from another origin', async () => {
    await open();
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'marea.check', token: 'fake', siteId: SITE_ID },
          origin: 'https://evil.test',
          source: frameWindow(),
        }),
      );
    });

    expect(submit().disabled).toBe(true);
  });
});

describe('sending the subscription', () => {
  it('refuses wrong data on the page, names the fields and sends nothing', async () => {
    const user = await open();
    giveToken();
    await user.type(within(dialog()).getByLabelText('Nome completo'), 'Ana');
    await user.type(within(dialog()).getByLabelText('E-mail'), 'nope');
    await user.type(within(dialog()).getByLabelText('CPF ou CNPJ'), '12345678901');
    await user.click(submit());
    const email = within(dialog()).getByLabelText('E-mail');
    const documentField = within(dialog()).getByLabelText('CPF ou CNPJ');

    expect(fetcher).not.toHaveBeenCalled();
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(documentField.getAttribute('aria-invalid')).toBe('true');
    expect(within(dialog()).getByLabelText('Nome completo').getAttribute('aria-invalid')).toBe(
      'false',
    );
    expect(within(dialog()).getByText('Confira o e-mail.')).toBeTruthy();
    expect(within(dialog()).getByText('Confira o CPF ou CNPJ.')).toBeTruthy();
    expect(documentField.getAttribute('aria-describedby')).toContain(
      within(dialog()).getByText('Confira o CPF ou CNPJ.').id,
    );
    expect(document.activeElement).toBe(email);
  });

  it('refuses a blank name', async () => {
    const user = await open();
    giveToken();
    await user.type(within(dialog()).getByLabelText('Nome completo'), '   ');
    await user.type(within(dialog()).getByLabelText('E-mail'), 'ana@example.test');
    await user.type(within(dialog()).getByLabelText('CPF ou CNPJ'), CPF);
    await user.click(submit());

    expect(within(dialog()).getByText('Escreva seu nome.')).toBeTruthy();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('keeps only the digits of a typed document, with or without punctuation', async () => {
    const user = await open();
    await user.type(within(dialog()).getByLabelText('CPF ou CNPJ'), '529.982.247-25');

    expect(within(dialog()).getByLabelText<HTMLInputElement>('CPF ou CNPJ').value).toBe(CPF);
  });

  it('sends a simple request to the studio with the token and shows the result', async () => {
    fetcher.mockReturnValue(answer({ ok: true, status: 'pending' }));
    const user = await open();
    giveToken('token-9');
    await fill(user);
    await user.click(submit());
    const { url, init, body } = sent();

    expect(url).toBe(`${STUDIO}/api/planos/assinar`);
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('omit');
    expect(init?.headers).toEqual({ 'content-type': 'text/plain;charset=UTF-8' });
    expect(body).toEqual({
      planId: 'basic00001',
      cycle: 'month',
      name: 'Ana Souza',
      email: 'ana@example.test',
      document: CPF,
      turnstile: 'token-9',
    });
    expect(await screen.findByText(/A cobrança foi enviada para ana@example\.test/u)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Assinatura criada' })).toBeTruthy();
    const heading = screen.getByRole('heading', { name: 'Assinatura criada' });

    expect(heading.getAttribute('aria-describedby')).toBe(
      screen.getByText(/A cobrança foi enviada/u).id,
    );
    expect(document.activeElement).toBe(heading);
  });

  it('tells a trial that the first charge comes when it ends', async () => {
    fetcher.mockReturnValue(answer({ ok: true, status: 'trial' }));
    const user = await open(plans({ trial: { on: true, days: 7, askCard: false } }));
    giveToken();
    await fill(user);
    await user.click(submit());

    expect(await screen.findByText(/Seu teste grátis começou/u)).toBeTruthy();
  });

  it('sends the chosen cycle', async () => {
    fetcher.mockReturnValue(answer({ ok: true, status: 'pending' }));
    const user = await open(plans({ billing: { cycle: 'ambos', annualDiscount: 10 } }));
    giveToken();
    await fill(user, '11222333000181');
    await user.click(within(dialog()).getAllByRole('radio')[1] ?? planButton());
    await user.click(submit());

    expect(sent().body).toMatchObject({ cycle: 'year', document: '11222333000181' });
  });

  it('sends only once when the button is pressed twice, and waits for the answer', async () => {
    const gate: { release?: (value: Response) => void } = {};
    fetcher.mockReturnValue(
      new Promise<Response>((resolve) => {
        gate.release = resolve;
      }),
    );
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());
    const sending = within(dialog()).getByRole<HTMLButtonElement>('button', { name: 'Enviando…' });
    await user.click(sending);
    await user.keyboard('{Escape}');

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(sending.disabled).toBe(true);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await act(async () => {
      gate.release?.(
        new Response(JSON.stringify({ ok: true, status: 'pending' }), { status: 201 }),
      );
      await Promise.resolve();
    });

    expect(await screen.findByText(/A cobrança foi enviada/u)).toBeTruthy();
  });

  it.each([
    ['request.invalid', 400, 'Pedido inválido. Recarregue a página e tente de novo.'],
    ['captcha.failed', 400, 'Não foi possível confirmar que você não é um robô. Tente de novo.'],
    ['request.rate_limited', 429, 'Muitos pedidos. Espere um pouco e tente de novo.'],
    ['request.forbidden', 403, 'Este pedido não foi permitido.'],
    ['subscribe.unavailable', 409, 'Este site não está aceitando assinaturas agora.'],
    ['subscribe.duplicate', 409, 'Já existe uma assinatura ativa com este e-mail.'],
    ['subscribe.rejected', 400, 'O Asaas recusou os dados. Confira o CPF ou CNPJ e tente de novo.'],
    ['asaas.unavailable', 502, 'O Asaas não respondeu agora. Tente de novo em instantes.'],
    ['error.unexpected', 500, 'Algo deu errado. Tente de novo.'],
  ])('answers %s with its own message and asks for a new token', async (code, status, text) => {
    fetcher.mockReturnValue(answer({ error: code }, status));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(text);
    expect(submit().disabled).toBe(true);
    expect(within(dialog()).getByText('Fazendo a verificação de segurança…')).toBeTruthy();
    giveToken('token-2');

    expect(submit().disabled).toBe(false);
  });

  it.each([
    ['text that is not an answer', () => Promise.resolve(new Response('<html>', { status: 500 }))],
    ['an unknown error code', () => answer({ error: 'db.exploded' }, 500)],
    ['a success the server did not send', () => answer({ ok: true, status: 'active' }, 201)],
    ['a success with an error status', () => answer({ ok: true, status: 'pending' }, 500)],
  ])('shows a generic message for %s and never the raw text', async (_name, reply) => {
    fetcher.mockImplementation(reply);
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe('Algo deu errado. Tente de novo.');
  });

  it('sends a request that gives up after a while', async () => {
    fetcher.mockReturnValue(answer({ ok: true, status: 'pending' }));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());
    const { signal } = sent().init ?? {};

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
  });

  it('does not claim nothing was sent when the request times out', async () => {
    fetcher.mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(
      'O serviço demorou demais para responder. A assinatura pode ter sido criada: confira seu e-mail antes de tentar de novo.',
    );
    expect(submit().disabled).toBe(true);
    giveToken('token-2');

    expect(submit().disabled).toBe(false);
  });

  it('moves the focus to the dialog while sending and to the message after an error', async () => {
    fetcher.mockReturnValue(answer({ error: 'subscribe.duplicate' }, 409));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());
    const message = await screen.findByRole('alert');

    expect(document.activeElement).toBe(message);
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it('says there is no connection when the request fails and keeps what was typed', async () => {
    fetcher.mockRejectedValue(new TypeError('Failed to fetch'));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível falar com o serviço. Tente de novo em instantes.',
    );
    expect(within(dialog()).getByLabelText<HTMLInputElement>('CPF ou CNPJ').value).toBe(CPF);
    await waitFor(() => {
      expect(submit().disabled).toBe(true);
    });
  });

  it('keeps the typed e-mail and document out of the address and the console', async () => {
    const log = vi.spyOn(console, 'log');
    const error = vi.spyOn(console, 'error');
    fetcher.mockReturnValue(answer({ ok: true, status: 'pending' }));
    const user = await open();
    giveToken();
    await fill(user);
    await user.click(submit());
    await screen.findByText(/A cobrança foi enviada/u);

    expect(sent().url).not.toContain('ana@');
    expect(sent().url).not.toContain(CPF);
    expect(window.location.href).not.toContain(CPF);
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});
