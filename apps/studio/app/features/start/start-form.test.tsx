import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Start, StartResult } from './start.ts';
import { StartForm, StartScreen, startStyleUrl } from './index.ts';

afterEach(cleanup);

const DESCRIPTION = 'Padaria artesanal com pães naturais';
const NO_PURPOSE = { goals: [] };

function open(start: Start, needsConfirm = false, used = 0) {
  const user = userEvent.setup();
  const onCreated = vi.fn();
  let counter = 0;
  const newId = () => {
    counter += 1;
    return `request-${String(counter).padStart(4, '0')}`;
  };
  render(
    <StartForm
      locale="pt-BR"
      siteId="site-1"
      descriptionMin={10}
      descriptionMax={1000}
      start={start}
      needsConfirm={needsConfirm}
      usage={{ used, quota: 30 }}
      onCreated={onCreated}
      newId={newId}
    />,
  );
  return { user, onCreated };
}

const field = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Descreva o seu negócio' });

const describeAndCreate = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(field(), DESCRIPTION);
  await user.click(screen.getByRole('button', { name: 'Criar página' }));
};

const pending = () => {
  const answer: { settle: (result: StartResult) => void } = { settle: () => undefined };
  const start = vi.fn<Start>(
    () =>
      new Promise<StartResult>((resolve) => {
        answer.settle = resolve;
      }),
  );
  return { start, answer };
};

describe('start form', () => {
  it('creates the page from the keyboard and opens the editor', async () => {
    const start = vi.fn<Start>(() => Promise.resolve({ type: 'created' }));
    const { user, onCreated } = open(start);

    await user.type(field(), DESCRIPTION);
    await user.keyboard('{Tab>8/}{Enter}');

    expect(start).toHaveBeenCalledExactlyOnceWith('request-0001', DESCRIPTION, false, NO_PURPOSE);
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it('announces the progress, locks the form and keeps editing by hand reachable', async () => {
    const { start, answer } = pending();
    const { user, onCreated } = open(start);

    await describeAndCreate(user);

    expect(screen.getByRole('status').textContent).toContain('A IA está montando a página');
    expect(screen.getByRole('progressbar', { name: 'Criando a página…' })).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Criando a página…' }).disabled,
    ).toBe(true);
    expect(field().readOnly).toBe(true);
    expect(screen.getByRole('link', { name: 'Editar à mão' }).getAttribute('href')).toBe(
      '/editar/site-1',
    );
    expect(start).toHaveBeenCalledOnce();

    answer.settle({ type: 'created' });
    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalledOnce();
    });
  });

  it('announces a failure with the refund and retries with a new request id', async () => {
    const start = vi
      .fn<Start>()
      .mockResolvedValueOnce({
        type: 'refused',
        error: 'ai.answer_invalid',
        params: { refunded: 1 },
      })
      .mockResolvedValueOnce({ type: 'created' });
    const { user, onCreated } = open(start);

    await describeAndCreate(user);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('A resposta da IA não pôde ser usada');
    expect(alert.textContent).toContain('Nenhum crédito foi gasto.');
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(field().readOnly).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Criar página' }));

    expect(start.mock.calls.map(([requestId]) => requestId)).toEqual([
      'request-0001',
      'request-0002',
    ]);
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it.each<[string, StartResult[], string[]]>([
    [
      'the same creation is still running',
      [{ type: 'refused', error: 'ai.busy' }, { type: 'created' }],
      ['request-0001', 'request-0001'],
    ],
    [
      'the server never answered, then answered a refusal',
      [
        { type: 'refused', error: 'error.unexpected', unanswered: true },
        { type: 'refused', error: 'error.unexpected' },
        { type: 'created' },
      ],
      ['request-0001', 'request-0001', 'request-0002'],
    ],
  ])('keeps the request id only while %s', async (_case, results, ids) => {
    const start = vi.fn<Start>();
    for (const result of results) start.mockResolvedValueOnce(result);
    const { user } = open(start);

    await describeAndCreate(user);
    for (let retry = 1; retry < ids.length; retry += 1) {
      await screen.findByRole('alert');
      await user.click(screen.getByRole('button', { name: 'Criar página' }));
    }

    expect(start.mock.calls.map(([requestId]) => requestId)).toEqual(ids);
  });

  it.each([
    ['ai.quota_reached', '/ia/chave'],
    ['ai.exhausted', '/ia/chave'],
    ['ai.own_key_exhausted', undefined],
    ['request.rate_limited', undefined],
  ] as const)('after %s offers the own key only when it helps', async (error, href) => {
    const { user } = open(vi.fn<Start>().mockResolvedValue({ type: 'refused', error }));

    await describeAndCreate(user);

    await screen.findByRole('alert');
    const link = screen.queryByRole('link', { name: /Conecte sua chave/ });
    expect(link?.getAttribute('href')).toBe(href);
    expect(screen.getByRole('link', { name: /à mão/ })).toBeTruthy();
  });

  it('leaves the offer to the meter when the credits are already spent', async () => {
    const refused = { type: 'refused', error: 'ai.quota_reached' } as const;
    const { user } = open(vi.fn<Start>().mockResolvedValue(refused), false, 30);

    await describeAndCreate(user);

    await screen.findByRole('alert');
    expect(screen.queryByRole('link', { name: /Conecte sua chave/ })).toBeNull();
  });

  it('asks for an explicit confirmation before replacing a page with content', async () => {
    const start = vi.fn<Start>(() => Promise.resolve({ type: 'created' }));
    const { user } = open(start, true);
    const confirm = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Entendo que a página atual será trocada pela nova',
    });

    expect(confirm.required).toBe(true);
    await user.click(confirm);
    await describeAndCreate(user);

    expect(start).toHaveBeenCalledExactlyOnceWith('request-0001', DESCRIPTION, true, NO_PURPOSE);
  });

  it('shows the confirmation when the server asks for it', async () => {
    const start = vi.fn<Start>(() =>
      Promise.resolve({ type: 'refused', error: 'ai.replace_confirm' }),
    );
    const { user } = open(start);

    expect(screen.queryByRole('checkbox')).toBeNull();
    await describeAndCreate(user);

    expect(await screen.findByRole('checkbox')).toBeTruthy();
    expect(start).toHaveBeenCalledWith('request-0001', DESCRIPTION, false, NO_PURPOSE);
  });

  it.each<[string, StartResult, string]>([
    [
      'a failure that charged nothing',
      { type: 'refused', error: 'ai.key_rejected' },
      'O Google recusou a sua chave',
    ],
    ['a signed out owner', { type: 'signedOut' }, 'Sua sessão expirou'],
  ])('tells %s what happened without a refund note', async (_case, result, text) => {
    const { user } = open(vi.fn<Start>(() => Promise.resolve(result)));

    await describeAndCreate(user);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(text);
    expect(alert.textContent).not.toContain('Nenhum crédito');
  });

  it('labels the field with its limits for screen readers', () => {
    open(vi.fn<Start>());

    expect(field().getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText(/De 10 a 1000 caracteres/)).toBeTruthy();
    expect(field().maxLength).toBe(1000);
    expect(field().minLength).toBe(10);
  });

  it('keeps the blank page path as a described card and uses no inline style', () => {
    const { container } = render(
      <StartForm
        locale="pt-BR"
        siteId="site-1"
        descriptionMin={10}
        descriptionMax={1000}
        start={vi.fn<Start>()}
        needsConfirm={false}
        usage={{ used: 0, quota: 30 }}
        onCreated={vi.fn()}
      />,
    );

    const link = screen.getByRole('link', { name: 'Editar à mão' });
    expect(link.getAttribute('href')).toBe('/editar/site-1');
    expect(link.closest('.start-option')?.textContent).toContain('Abra o editor e monte à mão');
    expect(container.querySelector('[style]')).toBeNull();
  });

  it('turns the background and the entrance off for reduced motion and transparency', () => {
    const css = readFileSync(resolve(process.cwd(), 'app/features/start/start.css'), 'utf8');
    const motion = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

    expect(motion).toContain('animation: none');
    expect(css).toContain('@media (prefers-reduced-transparency: reduce)');
    expect(css).toContain('backdrop-filter: none');
  });

  it('draws the mockup screen: title, site name, skip link and the free address', () => {
    render(
      <StartScreen
        locale="pt-BR"
        data={{
          id: 'site-1',
          name: 'Padaria Sol',
          slug: 'padaria-sol',
          descriptionMin: 10,
          descriptionMax: 1000,
          needsConfirm: false,
          aiUsage: { used: 1, quota: 30 },
          aiKeyConnected: false,
          purpose: NO_PURPOSE,
        }}
        start={vi.fn<Start>()}
        onCreated={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Descreva seu negócio.A página aparece.',
    );
    expect(screen.getByText('Padaria Sol')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Pular e abrir o editor' }).getAttribute('href')).toBe(
      '/editar/site-1',
    );
    expect(screen.getByRole('contentinfo').textContent).toContain('padaria-sol.');
    expect(screen.getByRole('link', { name: 'Editar à mão' })).toBeTruthy();
    expect(typeof startStyleUrl).toBe('string');
  });

  it('keeps touch targets, the vertical resize and the light logo ring in the stylesheet', () => {
    const css = readFileSync(resolve(process.cwd(), 'app/features/start/start.css'), 'utf8');

    expect(css).toMatch(/\.start-skip \{[^}]*min-height: 44px/);
    expect(css).toMatch(/\.start-confirm \{[^}]*min-height: 44px/);
    expect(css).toContain('resize: vertical');
    expect(css).toContain('.start-header circle[mask]');
    expect(css).toContain('@media (max-width: 720px), (pointer: coarse)');
  });
});
