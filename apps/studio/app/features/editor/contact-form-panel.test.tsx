import { enableApp } from '@marea/apps-kit';
import { LANGUAGES } from '@marea/schema';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSection, newContactField } from '../../lib/sections.ts';
import { addItem } from './items.ts';
import { addSection } from './ops.ts';
import { found, open, site } from './render-editor.tsx';

afterEach(cleanup);

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const notifyOf = () =>
  screen.getByRole<HTMLButtonElement>('switch', {
    name: 'Avisar por e-mail quando chegar uma mensagem',
  });
const canvas = () => within(screen.getByTestId('canvas'));
const form = () => document.querySelector<HTMLElement>('[data-type="contact"]');
const controls = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-type="contact"] .mb-contact-input'));
const labels = () =>
  Array.from(
    document.querySelectorAll('[data-type="contact"] .mb-contact-label'),
    (label) => label.textContent,
  );

const contact = createSection('contact', 'contactsec1', 'pt-BR');
const withForm = addSection(site, contact, null);
const withApp = enableApp(withForm, 'contact_form', contact);

async function openApp(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Formulário de contato' }));
  return user;
}

describe('contact form app card and switch', () => {
  it('is listed as off, with three steps and the note that the message list is not in the panel yet', async () => {
    const user = await openApp();

    expect(screen.getByRole('heading', { name: 'Formulário de contato' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.getByRole('note').textContent).toMatch(
      /já podem enviar mensagens pela página publicada/u,
    );
    expect(screen.queryByRole('switch', { name: /Avisar por e-mail/u })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Formulário de contato')).toBeTruthy();
  });

  it('turns on, adds the contact section with three fields and draws a disabled preview', async () => {
    const user = await openApp();
    await user.click(switchOf());

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(labels()).toEqual(['Nome *', 'E-mail *', 'Mensagem']);
    expect(controls().map((control) => control.tagName)).toEqual(['INPUT', 'INPUT', 'TEXTAREA']);
    expect(found(form()).querySelector('fieldset')?.disabled).toBe(true);
    expect(canvas().getByText('Fale com a gente', { selector: 'h2' })).toBeTruthy();
    expect(found(form()).querySelector('.mb-contact-note')?.textContent).toMatch(/Prévia/u);
  });

  it('undoes turning the app on in one step, taking the new section away too', async () => {
    const user = await openApp();
    await user.click(switchOf());
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(form()).toBeNull();
  });

  it('links the contact section the page already has, without adding another', async () => {
    const user = await openApp({ site: withForm });
    await user.click(switchOf());

    expect(document.querySelectorAll('[data-type="contact"]')).toHaveLength(1);
    expect(screen.getByText(/Usa a seção "Formulário de contato"/u)).toBeTruthy();
  });

  it('keeps the e-mail notice on by default, saves the choice and keeps it across off and on', async () => {
    const user = await openApp();
    await user.click(switchOf());

    expect(notifyOf().getAttribute('aria-checked')).toBe('true');

    await user.click(notifyOf());

    expect(notifyOf().getAttribute('aria-checked')).toBe('false');

    await user.click(switchOf());
    await user.click(switchOf());

    expect(notifyOf().getAttribute('aria-checked')).toBe('false');
  });

  it('undoes the e-mail notice choice', async () => {
    const user = await openApp();
    await user.click(switchOf());
    await user.click(notifyOf());
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(notifyOf().getAttribute('aria-checked')).toBe('true');
  });

  it('draws only the title while the app is off, and the form once it is on', async () => {
    const user = await openApp({ site: withForm });

    expect(canvas().getByText('Fale com a gente', { selector: 'h2' })).toBeTruthy();
    expect(controls()).toHaveLength(0);

    await user.click(switchOf());

    expect(controls()).toHaveLength(3);

    await user.click(switchOf());

    expect(controls()).toHaveLength(0);
  });
});

const panel = () => within(found(document.querySelectorAll('aside')[1]));
const items = () => panel().getAllByRole('listitem');
const item = (index: number) => within(found(items()[index]));

async function selectSection() {
  const user = open({ site: withApp });
  const sections = within(found(document.querySelector('aside')));
  await user.click(sections.getByRole('button', { name: 'Formulário de contato' }));
  await user.click(screen.getByRole('tab', { name: 'Itens' }));
  return user;
}

async function selectWith(site: typeof withForm) {
  const user = open({ site });
  const sections = within(found(document.querySelector('aside')));
  await user.click(sections.getByRole('button', { name: 'Formulário de contato' }));
  return user;
}

describe('hint on a contact section that the app does not use', () => {
  it('explains that the app is off and opens the app panel from a button', async () => {
    const user = await selectWith(withForm);

    expect(screen.getByText(/mostra só o título/u)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Abrir o app Formulário de contato' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });

  it('is not shown while the app uses the section', async () => {
    await selectWith(withApp);

    expect(screen.queryByRole('button', { name: 'Abrir o app Formulário de contato' })).toBeNull();
  });
});

describe('contact fields in the inspector', () => {
  it('lists each field with its label, type and required flag', async () => {
    await selectSection();

    expect(items()).toHaveLength(3);
    expect(item(0).getByLabelText<HTMLInputElement>('Rótulo do campo').value).toBe('Nome');
    expect(item(0).getByRole('combobox', { name: 'Tipo de campo' })).toHaveProperty(
      'value',
      'name',
    );
    expect(item(0).getByRole<HTMLInputElement>('checkbox', { name: 'Obrigatório' }).checked).toBe(
      true,
    );
    expect(item(2).getByRole<HTMLInputElement>('checkbox', { name: 'Obrigatório' }).checked).toBe(
      false,
    );
  });

  it('shows a typed label on the canvas', async () => {
    const user = await selectSection();
    const label = item(0).getByLabelText('Rótulo do campo');
    await user.clear(label);
    await user.type(label, 'Seu nome completo');
    await user.tab();

    expect(labels()[0]).toBe('Seu nome completo *');
  });

  it('refuses an empty label and says why', async () => {
    const user = await selectSection();
    await user.clear(item(0).getByLabelText('Rótulo do campo'));

    expect(item(0).getByText('Preencha este campo.')).toBeTruthy();
  });

  it('changes the type of a field and the control on the canvas', async () => {
    const user = await selectSection();
    await user.selectOptions(item(2).getByRole('combobox', { name: 'Tipo de campo' }), 'phone');

    expect(controls()[2]?.getAttribute('type')).toBe('tel');
    expect(controls()[2]?.tagName).toBe('INPUT');
  });

  it('offers the e-mail type only while no other field is an e-mail', async () => {
    const user = await selectSection();
    const optionsOf = (index: number) =>
      within(item(index).getByRole('combobox', { name: 'Tipo de campo' }))
        .getAllByRole<HTMLOptionElement>('option')
        .map((option) => option.value);

    expect(optionsOf(0)).toEqual(['name', 'phone', 'text', 'long_text']);
    expect(optionsOf(1)).toEqual(['name', 'email', 'phone', 'text', 'long_text']);
    expect(screen.getAllByText('Só um campo pode ser do tipo e-mail.')).toHaveLength(1);
    expect(
      item(0).getByRole('combobox', { name: 'Tipo de campo' }).getAttribute('aria-describedby'),
    ).toBe(panel().getByText('Só um campo pode ser do tipo e-mail.').id);
    expect(
      item(1).getByRole('combobox', { name: 'Tipo de campo' }).getAttribute('aria-describedby'),
    ).toBeNull();

    await user.selectOptions(item(1).getByRole('combobox', { name: 'Tipo de campo' }), 'text');

    expect(optionsOf(0)).toContain('email');
    expect(screen.queryByText('Só um campo pode ser do tipo e-mail.')).toBeNull();
  });

  it('keeps one field required: it cannot be unchecked or removed', async () => {
    const user = await selectSection();
    await user.click(item(1).getByRole('checkbox', { name: 'Obrigatório' }));

    const last = () => item(0).getByRole<HTMLInputElement>('checkbox', { name: 'Obrigatório' });

    expect(last().disabled).toBe(true);
    expect(last().checked).toBe(true);
    expect(item(0).getByText('Pelo menos um campo precisa ser obrigatório.')).toBeTruthy();
    expect(item(0).getByRole<HTMLButtonElement>('button', { name: 'Remover item' }).disabled).toBe(
      true,
    );

    await user.click(item(2).getByRole('checkbox', { name: 'Obrigatório' }));

    expect(last().disabled).toBe(false);
  });

  it('adds fields up to the limit of eight, as optional text fields, and says when it is full', async () => {
    const user = await selectSection();
    const add = () => panel().getByRole<HTMLButtonElement>('button', { name: 'Adicionar item' });
    await user.click(add());

    expect(items()).toHaveLength(4);
    expect(item(3).getByLabelText<HTMLInputElement>('Rótulo do campo').value).toBe('Novo campo');
    expect(item(3).getByRole('combobox', { name: 'Tipo de campo' })).toHaveProperty(
      'value',
      'text',
    );
    expect(item(3).getByRole<HTMLInputElement>('checkbox', { name: 'Obrigatório' }).checked).toBe(
      false,
    );
    expect(controls()).toHaveLength(4);

    for (let count = 4; count < 8; count += 1) await user.click(add());

    expect(items()).toHaveLength(8);
    expect(add().disabled).toBe(true);
    expect(panel().getByText('Máximo de itens: 8.')).toBeTruthy();
  });

  it('removes fields while a required one is left, and stops at one field', async () => {
    const user = await selectSection();
    await user.click(item(2).getByRole('button', { name: 'Remover item' }));
    await user.click(item(1).getByRole('button', { name: 'Remover item' }));

    expect(items()).toHaveLength(1);
    expect(item(0).getByRole<HTMLButtonElement>('button', { name: 'Remover item' }).disabled).toBe(
      true,
    );
    expect(controls()).toHaveLength(1);
  });

  it('moves fields and undoes each change as one step', async () => {
    const user = await selectSection();
    await user.click(item(0).getByRole('button', { name: 'Mover para baixo' }));

    expect(labels()).toEqual(['E-mail *', 'Nome *', 'Mensagem']);

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(labels()).toEqual(['Nome *', 'E-mail *', 'Mensagem']);

    await user.click(panel().getByRole('button', { name: 'Adicionar item' }));
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(items()).toHaveLength(3);
  });
});

const labelsIn = (language: (typeof LANGUAGES)[number]) =>
  createSection('contact', 'contactsec1', language).items.flatMap((entry) =>
    'label' in entry ? [entry.label] : [],
  );

describe('contact field defaults in the editor language', () => {
  it.each(LANGUAGES)('writes the default fields and a new field in %s', (language) => {
    const section = createSection('contact', 'contactsec1', language);
    const added = newContactField('field000009', language);

    expect(labelsIn(language)).toHaveLength(3);
    expect(labelsIn(language).every((text) => text.length > 0)).toBe(true);
    expect(added.label.length).toBeGreaterThan(0);
    expect(Object.keys(section.content)).toContain('button');
  });

  it('differs between languages and follows the main language of the site', () => {
    expect(labelsIn('en')).toEqual(['Name', 'E-mail', 'Message']);
    expect(labelsIn('pt-BR')).toEqual(['Nome', 'E-mail', 'Mensagem']);
    expect(new Set(LANGUAGES.map((language) => labelsIn(language).join('|'))).size).toBeGreaterThan(
      8,
    );
  });

  it('adds a new field in the main language of the site', () => {
    const english = { ...withForm, i18n: { ...withForm.i18n, main: 'en' as const } };
    const added = addItem(english, 'contactsec1', 'field000009');
    const section = added.sections.find((entry) => entry.id === 'contactsec1');

    expect(section?.items.at(-1)).toMatchObject({ id: 'field000009', label: 'New field' });
  });
});
