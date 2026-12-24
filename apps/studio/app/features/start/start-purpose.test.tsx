import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Purpose } from '../../lib/purpose.ts';
import { sendStart, StartForm } from './index.ts';
import type { Start } from './start.ts';

afterEach(cleanup);

const DESCRIPTION = 'Padaria artesanal com pães naturais';

function open(start: Start, initialPurpose?: Purpose, locale: 'pt-BR' | 'de' = 'pt-BR') {
  const user = userEvent.setup();
  let counter = 0;
  const newId = () => {
    counter += 1;
    return `request-${String(counter).padStart(4, '0')}`;
  };
  const { container } = render(
    <StartForm
      locale={locale}
      siteId="site-1"
      descriptionMin={10}
      descriptionMax={1000}
      start={start}
      needsConfirm={false}
      usage={{ used: 0, quota: 30 }}
      onCreated={vi.fn()}
      newId={newId}
      {...(initialPurpose && { initialPurpose })}
    />,
  );
  return { user, container };
}

const goal = (name: string) => screen.getByRole('button', { name });
const vibe = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });

const submit = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole('textbox', { name: 'Descreva o seu negócio' }), DESCRIPTION);
  await user.click(screen.getByRole('button', { name: 'Criar página' }));
};

describe('keyboard order', () => {
  it('still reaches the create button right after the description, then the choices', async () => {
    const { user } = open(vi.fn<Start>());

    await user.type(screen.getByRole('textbox', { name: 'Descreva o seu negócio' }), DESCRIPTION);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Criar página' }));

    await user.tab();
    expect(document.activeElement).toBe(goal('Vender'));
  });
});

describe('goals on the start screen', () => {
  it('offers the seven goals as toggle buttons of at least 44 px', () => {
    open(vi.fn<Start>());

    const group = screen.getByRole('group', { name: /Objetivo da página \(até 2\)/ });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Vender',
      'Receber contatos',
      'Agendar',
      'Mostrar portfólio',
      'Informar',
      'Divulgar evento',
      'Outro',
    ]);
    for (const button of buttons) {
      expect(button.getAttribute('aria-pressed')).toBe('false');
      expect(button.className).toContain('min-h-11');
    }
  });

  it('stops at two goals, says why and frees a slot when one is cleared', async () => {
    const { user } = open(vi.fn<Start>());

    await user.click(goal('Vender'));
    await user.click(goal('Agendar'));

    expect(screen.getByText('Você já marcou 2. Desmarque um para trocar.')).toBeTruthy();
    expect((goal('Outro') as HTMLButtonElement).disabled).toBe(true);
    expect(goal('Vender').getAttribute('aria-pressed')).toBe('true');

    await user.click(goal('Vender'));
    await user.click(goal('Outro'));

    expect(goal('Outro').getAttribute('aria-pressed')).toBe('true');
    expect(goal('Vender').getAttribute('aria-pressed')).toBe('false');
  });

  it('shows the goals saved on the site', () => {
    open(vi.fn<Start>(), { goals: ['event'], vibe: 'creative' });

    expect(goal('Divulgar evento').getAttribute('aria-pressed')).toBe('true');
    expect(vibe(/^Criativa/).checked).toBe(true);
  });
});

describe('vibes on the start screen', () => {
  it('offers the five vibes of the mockup as one radio group with nothing chosen', () => {
    open(vi.fn<Start>());

    const group = screen.getByRole('group', { name: 'Escolha a vibe' });
    const radios = within(group).getAllByRole<HTMLInputElement>('radio');
    expect(radios.map((radio) => radio.value)).toEqual([
      'warm',
      'trustworthy',
      'creative',
      'premium',
      'natural',
    ]);
    expect(radios.some((radio) => radio.checked)).toBe(false);
    expect(vibe(/^Premium/).getAttribute('type')).toBe('radio');
    expect(screen.queryByRole('button', { name: 'Sem preferência' })).toBeNull();
  });

  it('names each vibe with its description for screen readers', () => {
    open(vi.fn<Start>());

    expect(vibe(/^Calorosa, Pôr do sol, acolhedora$/)).toBeTruthy();
    expect(vibe(/^Natural, Verde calmo em fluxo$/)).toBeTruthy();
  });

  it('chooses one at a time and clears the choice', async () => {
    const { user } = open(vi.fn<Start>());

    await user.click(vibe(/^Confiável/));
    await user.click(vibe(/^Premium/));

    expect(vibe(/^Confiável/).checked).toBe(false);
    expect(vibe(/^Premium/).checked).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Sem preferência' }));

    expect(vibe(/^Premium/).checked).toBe(false);
  });
});

describe('sending the choices', () => {
  it('sends ids only, with the description', async () => {
    const start = vi.fn<Start>(() => Promise.resolve({ type: 'created' }));
    const { user } = open(start);

    await user.click(goal('Receber contatos'));
    await user.click(goal('Divulgar evento'));
    await user.click(vibe(/^Natural/));
    await submit(user);

    expect(start).toHaveBeenCalledExactlyOnceWith('request-0001', DESCRIPTION, false, {
      goals: ['capture_leads', 'event'],
      vibe: 'natural',
    });
  });

  it('puts only the chosen ids in the request body', async () => {
    const post = vi.fn<typeof fetch>(() => Promise.resolve(Response.json({ siteId: 'site-1' })));
    vi.stubGlobal('fetch', post);

    await sendStart('/criar')('request-0001', DESCRIPTION, false, {
      goals: ['book'],
      vibe: 'warm',
    });
    await sendStart('/criar')('request-0002', DESCRIPTION, false, { goals: [] });

    const bodies = post.mock.calls.map(([, init]) => {
      const body: unknown = JSON.parse(typeof init?.body === 'string' ? init.body : 'null');
      return body;
    });
    expect(bodies).toEqual([
      { requestId: 'request-0001', description: DESCRIPTION, goals: ['book'], vibe: 'warm' },
      { requestId: 'request-0002', description: DESCRIPTION },
    ]);
    vi.unstubAllGlobals();
  });

  it.each([
    ['a goal', async (user: ReturnType<typeof userEvent.setup>) => user.click(goal('Vender'))],
    ['a vibe', async (user: ReturnType<typeof userEvent.setup>) => user.click(vibe(/^Premium/))],
    [
      'the description',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.type(screen.getByRole('textbox', { name: 'Descreva o seu negócio' }), '!'),
    ],
  ])('does not reuse the request id of an unanswered try after editing %s', async (_case, edit) => {
    const start = vi
      .fn<Start>()
      .mockResolvedValueOnce({ type: 'refused', error: 'error.unexpected', unanswered: true })
      .mockResolvedValueOnce({ type: 'created' });
    const { user } = open(start);

    await submit(user);
    await screen.findByRole('alert');
    await edit(user);
    await user.click(screen.getByRole('button', { name: 'Criar página' }));

    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[1]?.[0]).toBe('request-0002');
  });

  it('locks the choices while the page is being made', async () => {
    const start = vi.fn<Start>(() => new Promise(() => undefined));
    const { user } = open(start);

    await user.click(goal('Vender'));
    await submit(user);

    expect((goal('Agendar') as HTMLButtonElement).disabled).toBe(true);
    expect(vibe(/^Criativa/).disabled).toBe(true);
  });
});

describe('look of the choices', () => {
  const css = () => readFileSync(resolve(process.cwd(), 'app/features/start/start.css'), 'utf8');

  it('uses no inline style and keeps long German labels inside the page', () => {
    const { container } = open(vi.fn<Start>(), undefined, 'de');

    expect(container.querySelector('[style]')).toBeNull();
    expect(screen.getByRole('radio', { name: /^Vertrauenswürdig/ })).toBeTruthy();
    expect(container.querySelectorAll('.wrap-anywhere').length).toBeGreaterThan(5);
  });

  it('lets the background follow the vibe without script and keeps the dark tone', () => {
    const sheet = css();

    for (const id of ['warm', 'trustworthy', 'creative', 'premium', 'natural']) {
      expect(sheet).toContain(`.start-vibes input[value='${id}']:checked) .start-bg::before`);
    }
    expect(sheet).toMatch(/\.start-screen \{[^}]*--marea-acbg: #0f3b44/);
    expect(sheet).toMatch(/\.start-goals \{[^}]*min-width: 0/);
  });
});
