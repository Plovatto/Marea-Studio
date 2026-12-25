import { enableApp, type ApprovedTestimonial } from '@marea/apps-kit';
import { LIMITS, testimonialItemId } from '@marea/schema';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSection } from '../../lib/sections.ts';
import { addSection } from './ops.ts';
import { expectTurnOnUndone, found, open, site } from './render-editor.tsx';

const manual = createSection('testimonials', 'testimsec1', 'pt-BR');
const withManual = addSection(site, manual, null);
const hosted = enableApp(withManual, 'testimonial_requests', manual);

const ID = (index: number) => `01890000-0000-7000-8000-${String(index).padStart(12, '0')}`;

const approved = (
  index: number,
  patch: Partial<ApprovedTestimonial> = {},
): ApprovedTestimonial => ({
  id: ID(index),
  author: `Pessoa ${String(index)}`,
  role: 'Dona',
  text: `Texto ${String(index)}`,
  showName: true,
  ...patch,
});

const answer = (testimonials: readonly ApprovedTestimonial[], status = 200, more = false) =>
  vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(JSON.stringify({ more, testimonials }), { status })),
  );

const slowFetch = () => {
  const pending: ((response: Response) => void)[] = [];
  const slow = vi.fn<typeof fetch>(
    () =>
      new Promise<Response>((resolve) => {
        pending.push(resolve);
      }),
  );
  return { slow, pending };
};

const body = (testimonials: readonly ApprovedTestimonial[]) =>
  new Response(JSON.stringify({ more: false, testimonials }));

const itemIdsOf = (target: typeof hosted) =>
  target.sections
    .flatMap((entry) =>
      entry.id === 'testimsec1' && entry.type === 'testimonials'
        ? entry.items.map((item) => item.id)
        : [],
    )
    .join(',');

const urlOf = (call: Parameters<typeof fetch> | undefined) =>
  typeof call?.[0] === 'string' ? call[0] : '';

const addedIdsOf = (call: Parameters<typeof fetch> | undefined) =>
  new URL(urlOf(call), 'http://studio.test').searchParams.get('ja');

const form = () => document.querySelector<HTMLElement>('.mb-testimonial-form');
const quotes = () =>
  Array.from(document.querySelectorAll('blockquote'), (quote) => quote.textContent);
const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });

async function openApp(target = withManual) {
  const user = open({ site: target });
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Depoimentos com aprovação' }));
  return user;
}

const PICKER = 'Adicionar depoimentos aprovados';

async function openPicker(
  list: readonly ApprovedTestimonial[],
  target = hosted,
  fetcher = answer(list),
) {
  vi.stubGlobal('fetch', fetcher);
  const user = open({ site: target });
  const sections = within(found(document.querySelector('aside')));
  await user.click(sections.getByRole('button', { name: 'Depoimentos' }));
  await user.click(screen.getByRole('tab', { name: 'Itens' }));
  await user.click(screen.getByRole('button', { name: PICKER }));
  return { user, fetcher };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('testimonials with approval: app card and switch', () => {
  it('is listed as off, with three steps and the note that nothing shows before publishing', async () => {
    const user = await openApp();

    expect(screen.getByRole('heading', { name: 'Depoimentos com aprovação' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.getByRole('note').textContent).toMatch(/Nada aparece no site sem você aprovar/u);

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));
    expect(screen.getByText('Depoimentos com aprovação')).toBeTruthy();
  });

  it('turns on over the manual section, keeps its testimonials and draws a disabled form preview', async () => {
    const user = await openApp();
    const manualQuotes = quotes();
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(quotes()).toEqual(manualQuotes);
    expect(found(form()).querySelector('fieldset')?.disabled).toBe(true);
    expect(found(form()).querySelectorAll('input[type="radio"]')).toHaveLength(2);
    expect(found(form()).textContent).toMatch(/Prévia/u);
  });

  it('turns on with no testimonials section by adding one, and undoes it in one step', async () => {
    const user = await openApp(site);

    await expectTurnOnUndone(user, switchOf, form);
  });

  it('turns off and keeps the section and its manual testimonials', async () => {
    const user = await openApp(hosted);
    const manualQuotes = quotes();
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(form()).toBeNull();
    expect(quotes()).toEqual(manualQuotes);
  });
});

describe('adding approved testimonials to the section', () => {
  it('has no button while the app is off', async () => {
    const user = open({ site: withManual });
    const sections = within(found(document.querySelector('aside')));
    await user.click(sections.getByRole('button', { name: 'Depoimentos' }));
    await user.click(screen.getByRole('tab', { name: 'Itens' }));

    expect(screen.queryByRole('button', { name: 'Adicionar depoimentos aprovados' })).toBeNull();
  });

  it('lists the approved ones with their name choice, then adds the chosen ones', async () => {
    const { user, fetcher } = await openPicker([approved(1), approved(2, { showName: false })]);

    expect(urlOf(fetcher.mock.calls[0])).toMatch(/^\/editar\/site-1\/depoimentos\?ja=/u);
    expect(addedIdsOf(fetcher.mock.calls[0])).toBe(itemIdsOf(hosted));
    expect(document.activeElement?.textContent).toBe('Depoimentos aprovados');
    expect(screen.getByText('Nome liberado')).toBeTruthy();
    expect(screen.getByText('Anônimo')).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: /Texto 1/u }));
    await user.click(screen.getByRole('checkbox', { name: /Texto 2/u }));
    await user.click(screen.getByRole('button', { name: 'Adicionar os escolhidos' }));

    expect(quotes().slice(-2)).toEqual(['Texto 1', 'Texto 2']);
    expect(document.body.textContent).toContain('Pessoa 1');
    expect(document.body.textContent).not.toContain('Pessoa 2');
    expect(screen.queryByRole('heading', { name: 'Depoimentos aprovados' })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Adicionar depoimentos aprovados' }),
    );
  });

  it('does not offer a testimonial that is already in the section', async () => {
    const copied = {
      ...hosted,
      sections: hosted.sections.map((entry) =>
        entry.id === 'testimsec1' && entry.type === 'testimonials'
          ? {
              ...entry,
              items: [
                ...entry.items,
                { id: testimonialItemId(ID(1)), text: 'Texto 1', author: 'Pessoa 1' },
              ],
            }
          : entry,
      ),
    };

    const { fetcher } = await openPicker([approved(1), approved(2)], copied);

    expect(addedIdsOf(fetcher.mock.calls[0])).toContain(testimonialItemId(ID(1)));
    expect(screen.queryByRole('checkbox', { name: /Texto 1/u })).toBeNull();
    expect(screen.getByRole('checkbox', { name: /Texto 2/u })).toBeTruthy();
  });

  it('never offers more than the room left in the section', async () => {
    const list = Array.from({ length: 12 }, (_, index) =>
      approved(index + 1, { text: `Texto ${String(index + 1)}.` }),
    );
    const { user } = await openPicker(list);
    const room = LIMITS.testimonials - 3;

    for (const entry of list.slice(0, room)) {
      await user.click(
        screen.getByRole('checkbox', { name: new RegExp(entry.text.replace('.', '\\.'), 'u') }),
      );
    }

    expect(screen.getByText(`Cabem mais ${String(room)} nesta seção.`)).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /Texto 12\./u }).disabled).toBe(
      true,
    );
  });

  it('says so when there is nothing to add and when the load fails, and the panel can be closed', async () => {
    const { user } = await openPicker([]);
    expect(screen.getByText('Não há depoimentos aprovados para adicionar.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByText('Não há depoimentos aprovados para adicionar.')).toBeNull();

    vi.stubGlobal('fetch', answer([], 500));
    await user.click(screen.getByRole('button', { name: PICKER }));
    const alert = await screen.findByRole('alert');
    await waitFor(() => {
      expect(document.activeElement).toBe(alert);
    });
    expect(alert.textContent).toMatch(/Não foi possível carregar/u);
  });

  it('tries again when the button is pressed after a failure, instead of closing', async () => {
    const { user } = await openPicker([], hosted, answer([], 500));
    await screen.findByRole('alert');

    vi.stubGlobal('fetch', answer([approved(1)]));
    await user.click(screen.getByRole('button', { name: PICKER }));

    expect(await screen.findByRole('checkbox', { name: /Texto 1/u })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ignores an answer that arrives after the panel was closed', async () => {
    const { slow, pending } = slowFetch();
    const { user } = await openPicker([], hosted, slow);
    expect(screen.getByText('Carregando…')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: PICKER }));
    expect(screen.queryByText('Carregando…')).toBeNull();
    const trigger = screen.getByRole('button', { name: PICKER });
    trigger.focus();
    pending[0]?.(body([approved(1)]));
    await waitFor(() => {
      expect(slow).toHaveBeenCalledTimes(1);
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });

    expect(screen.queryByRole('heading', { name: 'Depoimentos aprovados' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /Texto 1/u })).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('uses only the newest request when the panel is closed and opened again while loading', async () => {
    const { slow, pending } = slowFetch();
    const { user } = await openPicker([], hosted, slow);
    await user.click(screen.getByRole('button', { name: PICKER }));
    await user.click(screen.getByRole('button', { name: PICKER }));

    pending[1]?.(body([approved(2)]));
    expect(await screen.findByRole('checkbox', { name: /Texto 2/u })).toBeTruthy();
    pending[0]?.(body([approved(1)]));
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });

    expect(screen.queryByRole('checkbox', { name: /Texto 1/u })).toBeNull();
    expect(screen.getByRole('checkbox', { name: /Texto 2/u })).toBeTruthy();
  });

  it('says when more approved testimonials wait beyond the list', async () => {
    await openPicker([], hosted, answer([approved(1)], 200, true));

    expect(await screen.findByText(/Há mais depoimentos aprovados/u)).toBeTruthy();
  });

  it('does not say that more wait when the list is complete', async () => {
    await openPicker([approved(1)]);

    expect(screen.queryByText(/Há mais depoimentos aprovados/u)).toBeNull();
  });
});
