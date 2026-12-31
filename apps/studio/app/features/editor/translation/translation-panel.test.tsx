import { translationCredits } from '@marea/ai/browser';
import { LIMITS } from '@marea/schema';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { found, open } from '../render-editor.tsx';
import {
  baseSite,
  entryFor,
  fullEntries,
  sourceFields,
  translating,
} from './translation-fixture.ts';

afterEach(cleanup);

const HERO_TITLE = 's.hero000001.c.title';
const fields = sourceFields();
const sourceOf = (id: string) => fields.find((field) => field.id === id)?.text ?? '';

async function openTranslation(site = baseSite) {
  const user = open({ site });
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Tradução do site' }));
  return user;
}

const checkbox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const row = (name: string) => {
  const item = screen.getByText(name, { selector: 'span.font-semibold' }).closest('li');
  if (!item) throw new Error('row not found');
  return within(item);
};

const stateOf = (name: string) =>
  within(found(screen.getByText(name, { selector: 'span.font-semibold' }).parentElement)).getByText(
    /^(Completo|Pendente|Público|Fora do ar)$/,
  );

describe('Translation app card and switch', () => {
  it('is listed as off, with its own detail page and numbered steps', async () => {
    const user = open();
    await user.click(screen.getByRole('tab', { name: 'Apps' }));

    expect(screen.getByText('Tradução do site')).toBeTruthy();
    expect(screen.getAllByText('Desligado')).toHaveLength(11);

    await user.click(screen.getByRole('button', { name: 'Abrir: Tradução do site' }));

    const toggle = screen.getByRole('switch', { name: 'Ligar este app' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByRole('group', { name: 'Idiomas extras' })).toBeNull();
  });

  it('turns on with one extra language, never the original, and undoes it', async () => {
    const user = await openTranslation();

    await user.click(screen.getByRole('switch', { name: 'Ligar este app' }));

    expect(checkbox('English').checked).toBe(true);
    expect(screen.queryByRole('checkbox', { name: 'Português (Brasil)' })).toBeNull();
    expect(screen.getByText('Idioma original: Português (Brasil)')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(
      screen.getByRole('switch', { name: 'Ligar este app' }).getAttribute('aria-checked'),
    ).toBe('false');
    await user.click(screen.getByRole('button', { name: 'Refazer' }));
    expect(checkbox('English').checked).toBe(true);
  });

  it('turns off and keeps the settings for later', async () => {
    const user = await openTranslation(translating(['es']));

    await user.click(screen.getByRole('switch', { name: 'Ligar este app' }));
    expect(screen.queryByRole('group', { name: 'Idiomas extras' })).toBeNull();
    await user.click(screen.getByRole('switch', { name: 'Ligar este app' }));

    expect(checkbox('Español').checked).toBe(true);
  });
});

describe('languages, switcher and glossary', () => {
  it('picks languages by keyboard and keeps the last one', async () => {
    const user = await openTranslation(translating(['en']));

    expect(checkbox('English').disabled).toBe(true);
    checkbox('Español').focus();
    await user.keyboard(' ');

    expect(checkbox('Español').checked).toBe(true);
    expect(checkbox('English').disabled).toBe(false);
    await user.click(checkbox('Español'));
    expect(checkbox('Español').checked).toBe(false);
  });

  it('allows five languages and then locks the rest', async () => {
    await openTranslation(translating(['en', 'es', 'fr', 'de', 'it']));

    expect(checkbox('Nederlands').disabled).toBe(true);
    expect(checkbox('Italiano').disabled).toBe(false);
    expect(screen.getByText(/Limite de 5 idiomas atingido/)).toBeTruthy();
  });

  it('removing a language drops its translations and it can be picked again', async () => {
    const entries = { en: fullEntries('EN'), es: fullEntries('ES') };
    const user = await openTranslation(translating(['en', 'es'], entries));

    await user.click(checkbox('Español'));

    expect(screen.queryByText('Español', { selector: 'span.font-semibold' })).toBeNull();
    await user.click(checkbox('Español'));
    expect(row('Español').getByText(`0 de ${String(fields.length)} textos`)).toBeTruthy();
  });

  it('moves the switcher to the footer', async () => {
    const user = await openTranslation(translating(['en']));

    await user.click(screen.getByRole('radio', { name: 'No rodapé' }));

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'No rodapé' }).checked).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'No topo' }).checked).toBe(true);
  });

  it('saves the terms on leaving the field and refuses a list that is too long', async () => {
    const user = await openTranslation(translating(['en']));
    const terms = screen.getByRole('textbox', { name: 'Termos que não devem ser traduzidos' });

    await user.type(terms, 'Marea{Enter}Studio');
    await user.tab();

    expect((terms as HTMLTextAreaElement).value).toBe('Marea\nStudio');
    await user.clear(terms);
    await user.type(terms, 'x'.repeat(LIMITS.glossaryTerm + 1));
    await user.tab();

    expect(screen.getByText(/passa do limite/)).toBeTruthy();
  });
});

describe('languages, progress and estimate', () => {
  it('shows done of total per language and the stale ones do not count', async () => {
    const entries = {
      ...fullEntries('EN'),
      [HERO_TITLE]: entryFor('older', 'Old', 'manual'),
    };
    await openTranslation(translating(['en'], { en: entries }));

    const english = row('English');
    expect(
      english.getByText(`${String(fields.length - 1)} de ${String(fields.length)} textos`),
    ).toBeTruthy();
    expect(english.getByText('1 para revisar')).toBeTruthy();
    expect(english.queryByText('Completo')).toBeNull();
    expect(english.getByText('Pendente')).toBeTruthy();
  });

  it('marks a language complete when every text is translated', async () => {
    await openTranslation(translating(['en'], { en: fullEntries('EN') }));

    expect(row('English').getByText('Completo')).toBeTruthy();
    expect(screen.getByText('Nada a traduzir: nenhum texto mudou.')).toBeTruthy();
  });

  it('estimates characters and credits for what would be sent', async () => {
    await openTranslation(translating(['en', 'es']));

    const chars = fields.reduce((total, field) => total + field.text.length, 0);
    const lines = within(screen.getByRole('region', { name: 'Estimativa ao publicar' }));
    const credits = translationCredits(chars);
    const creditsWord = credits === 1 ? 'crédito' : 'créditos';
    expect(
      lines.getByText(
        `English: ${String(chars)} caracteres, cerca de ${String(credits)} ${creditsWord} de IA.`,
      ),
    ).toBeTruthy();
    expect(lines.getByText(/Español: .* caracteres/)).toBeTruthy();
  });
});

describe('reviewing the texts', () => {
  const staleSite = () =>
    translating(['en'], {
      en: {
        ...fullEntries('EN'),
        [HERO_TITLE]: entryFor('older', 'Old title', 'manual'),
        'meta.title': entryFor('older', 'Old shop', 'reviewed'),
      },
    });

  async function review(site = staleSite()) {
    const user = await openTranslation(site);
    await user.click(row('English').getByRole('button', { name: /Revisar textos/ }));
    return user;
  }

  it('shows the original next to the translation', async () => {
    await review();

    expect(screen.getAllByText(sourceOf(HERO_TITLE)).length).toBeGreaterThan(0);
    const input = screen.getAllByRole<HTMLInputElement>('textbox', { name: 'Tradução em English' });
    expect(input.some((field) => field.value === 'Old title')).toBe(true);
  });

  it('saves a manual text and marks it as written by the owner', async () => {
    const user = await review(translating(['en'], { en: fullEntries('EN') }));
    const [first] = screen.getAllByRole<HTMLInputElement>('textbox', {
      name: 'Tradução em English',
    });
    if (!first) throw new Error('no field');

    await user.clear(first);
    await user.type(first, 'Hand made');
    await user.click(
      within(first.closest('li') as HTMLElement).getByRole('button', { name: 'Salvar texto' }),
    );

    await waitFor(() => {
      expect(screen.getAllByText('Escrito por você').length).toBeGreaterThan(0);
    });
    expect(screen.getByDisplayValue('Hand made')).toBeTruthy();
  });

  it('keeps the save button off until the text changes', async () => {
    await review(translating(['en'], { en: fullEntries('EN') }));

    for (const save of screen.getAllByRole<HTMLButtonElement>('button', { name: 'Salvar texto' })) {
      expect(save.disabled).toBe(true);
    }
  });

  it('marks one stale text as still valid without changing the text', async () => {
    const user = await review();
    const before = screen.getAllByRole('button', { name: 'Ainda vale' });
    expect(before).toHaveLength(2);

    await user.click(found(before[0]));

    expect(screen.getAllByRole('button', { name: 'Ainda vale' })).toHaveLength(1);
    expect(
      row('English').getByText(`${String(fields.length - 1)} de ${String(fields.length)} textos`),
    ).toBeTruthy();
  });

  it('reviews all stale texts at once and the language becomes complete', async () => {
    const user = await review();

    await user.click(screen.getByRole('button', { name: 'Marcar todos como revisados' }));

    expect(screen.queryByRole('button', { name: 'Marcar todos como revisados' })).toBeNull();
    expect(stateOf('English').textContent).toBe('Completo');
    expect(screen.getAllByText(/Tudo revisado: publique de novo/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole('button', { name: 'Marcar todos como revisados' })).toBeTruthy();
  });

  it('discards a stale text so that it is translated again', async () => {
    const user = await review();
    const discard = screen.getAllByRole('button', { name: 'Descartar para retraduzir' });

    await user.click(found(discard[0]));

    expect(screen.getAllByRole('button', { name: 'Ainda vale' })).toHaveLength(1);
    expect(screen.getAllByText('Aguardando tradução').length).toBeGreaterThan(0);
  });
});

describe('reviewing many texts', () => {
  it('lists what needs attention first and every text with the other filter', async () => {
    const entries = {
      ...fullEntries('EN'),
      [HERO_TITLE]: entryFor('older', 'Old title', 'manual'),
    };
    const user = await openTranslation(translating(['en'], { en: entries }));
    await user.click(row('English').getByRole('button', { name: /Revisar textos/ }));

    expect(row('English').getAllByRole('textbox', { name: 'Tradução em English' })).toHaveLength(1);
    await user.click(screen.getByRole('radio', { name: 'Todos' }));

    expect(
      row('English').getAllByRole('textbox', { name: 'Tradução em English' }).length,
    ).toBeGreaterThan(1);
  });

  it('shows 25 at a time and a button for more', async () => {
    const user = await openTranslation(translating(['en'], { en: fullEntries('EN') }));
    await user.click(row('English').getByRole('button', { name: /Revisar textos/ }));
    const boxes = () => row('English').getAllByRole('textbox', { name: 'Tradução em English' });

    expect(fields.length).toBeGreaterThan(25);
    expect(boxes()).toHaveLength(25);
    expect(screen.getByText(`25 de ${String(fields.length)} textos na lista.`)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Mostrar mais' }));

    expect(boxes()).toHaveLength(Math.min(50, fields.length));
  });

  it('has one live region for the whole list, and marks the language of each text', async () => {
    const user = await openTranslation(translating(['en'], { en: fullEntries('EN') }));
    await user.click(row('English').getByRole('button', { name: /Revisar textos/ }));

    expect(row('English').getAllByRole('status')).toHaveLength(1);
    const [first] = row('English').getAllByRole('textbox', { name: 'Tradução em English' });
    expect(found(first).getAttribute('lang')).toBe('en');
    expect(document.querySelector('[lang="pt-BR"]')).toBeTruthy();
  });

  it('keeps a text that was typed and not saved when another text changes', async () => {
    const user = await openTranslation(translating(['en'], { en: fullEntries('EN') }));
    await user.click(row('English').getByRole('button', { name: /Revisar textos/ }));
    const [first] = row('English').getAllByRole<HTMLInputElement>('textbox', {
      name: 'Tradução em English',
    });
    await user.type(found(first), ' more');
    const typed = found(first).value;

    await user.click(
      found(row('English').getAllByRole('button', { name: 'Descartar para retraduzir' })[3]),
    );

    expect(typed.endsWith(' more')).toBe(true);
    expect(
      row('English').getAllByRole<HTMLInputElement>('textbox', { name: 'Tradução em English' })[0]
        ?.value,
    ).toBe(typed);
  });
});

describe('preview in a language', () => {
  it('shows the stored translations read only, and goes back to the original', async () => {
    const entries = {
      ...fullEntries('EN'),
      [HERO_TITLE]: entryFor(sourceOf(HERO_TITLE), 'Hello shop'),
    };
    const user = await openTranslation(translating(['en'], { en: entries }));
    expect(screen.getByTestId('canvas')).toBeTruthy();

    await user.click(row('English').getByRole('button', { name: /Ver prévia/ }));

    expect(screen.queryByTestId('canvas')).toBeNull();
    expect(screen.getByRole('region', { name: 'Prévia em English, só para ler.' })).toBeTruthy();
    expect(within(screen.getByTestId('translation-preview')).getByText('Hello shop')).toBeTruthy();
    expect(screen.getByTestId('translation-preview').querySelector('[lang="en"]')).toBeTruthy();
    expect(screen.getByTestId('translation-preview').className).toContain('overflow-clip');

    await user.click(screen.getByRole('button', { name: 'Voltar ao original' }));

    expect(screen.getByTestId('canvas')).toBeTruthy();
  });

  it('does not follow links or send forms', async () => {
    const user = await openTranslation(translating(['en']));
    await user.click(row('English').getByRole('button', { name: /Ver prévia/ }));
    const link = found(screen.getByTestId('translation-preview').querySelector('a[href]'));

    expect(fireEvent.click(link)).toBe(false);
  });

  it('shows the original text where a translation is missing', async () => {
    const user = await openTranslation(translating(['en']));

    await user.click(row('English').getByRole('button', { name: /Ver prévia/ }));

    expect(
      within(screen.getByTestId('translation-preview')).getByText(sourceOf(HERO_TITLE)),
    ).toBeTruthy();
  });
});
