import { enableSiteWide } from '@marea/apps-kit';
import { LANGUAGES, siteSchema } from '@marea/schema';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultSite } from '../../sites/default-site.ts';
import { open } from './render-editor.tsx';
import { whatsappTexts } from './whatsapp-panel.tsx';

afterEach(cleanup);

const switchOf = () => screen.getByRole<HTMLButtonElement>('switch', { name: 'Ligar este app' });
const phoneOf = () => screen.getByLabelText<HTMLInputElement>('Número do WhatsApp');
const labelOf = () => screen.getByLabelText<HTMLInputElement>('Texto do botão');
const messageOf = () => screen.getByLabelText<HTMLTextAreaElement>('Mensagem inicial');
const missing = () => screen.queryByText('Sem o número, o botão não aparece no site.');
const complaint = () => screen.queryByText(/Número inválido/);
const button = () => document.querySelector<HTMLAnchorElement>('.mb-whatsapp a');

async function openWhatsapp(options: Parameters<typeof open>[0] = {}) {
  const user = open(options);
  await user.click(screen.getByRole('tab', { name: 'Apps' }));
  await user.click(screen.getByRole('button', { name: 'Abrir: Botão de WhatsApp' }));
  return user;
}

async function turnOn(options: Parameters<typeof open>[0] = {}) {
  const user = await openWhatsapp(options);
  await user.click(switchOf());
  return user;
}

describe('WhatsApp app card and switch', () => {
  it('is listed as off with its own detail page and three steps', async () => {
    const user = await openWhatsapp();

    expect(screen.getByRole('heading', { name: 'Botão de WhatsApp' })).toBeTruthy();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    expect(
      within(screen.getByRole('list', { name: 'Passos' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.queryByLabelText('Número do WhatsApp')).toBeNull();
    expect(button()).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Voltar para os apps' }));

    expect(screen.getByText('Botão de WhatsApp')).toBeTruthy();
  });

  it('turns on with the texts of the site language, no number and no button yet', async () => {
    await turnOn();

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    expect(labelOf().value).toBe('Fale conosco');
    expect(messageOf().value).toBe('Olá! Vim pelo seu site.');
    expect(phoneOf().value).toBe('');
    expect(missing()).not.toBeNull();
    expect(button()).toBeNull();
  });

  it('takes the default texts from the language of the site, not of the editor', async () => {
    await turnOn({ locale: 'pt-BR', site: defaultSite('Shop', 'en') });

    expect(labelOf().value).toBe('Chat with us');
    expect(messageOf().value).toBe('Hi! I found you on your website.');
  });

  it('undoes turning the app on and off', async () => {
    const user = await turnOn();
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('false');
    await user.click(screen.getByRole('button', { name: 'Refazer' }));

    expect(switchOf().getAttribute('aria-checked')).toBe('true');
    await user.click(switchOf());

    expect(button()).toBeNull();
    expect(switchOf().getAttribute('aria-checked')).toBe('false');
  });
});

describe('WhatsApp settings', () => {
  it('keeps only the digits of what is typed and draws the button in the page', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '+55 (11) 91234-5678');

    expect(phoneOf().value).toBe('+55 (11) 91234-5678');
    expect(button()?.getAttribute('href')).toBe(
      'https://wa.me/5511912345678?text=Ol%C3%A1!%20Vim%20pelo%20seu%20site.',
    );
    expect(button()?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(missing()).toBeNull();

    fireEvent.blur(phoneOf());

    expect(phoneOf().value).toBe('5511912345678');
  });

  it('shows the error for a number that cannot work and draws no button', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '5511912345678');
    await user.clear(phoneOf());
    await user.type(phoneOf(), '0123456789');

    expect(complaint()).not.toBeNull();
    expect(phoneOf().getAttribute('aria-invalid')).toBe('true');
    expect(button()).toBeNull();

    await user.clear(phoneOf());
    await user.type(phoneOf(), '1234567');

    expect(complaint()).not.toBeNull();

    await user.type(phoneOf(), '8');

    expect(complaint()).toBeNull();
    expect(button()?.getAttribute('href')).toContain('https://wa.me/12345678');
  });

  it('rejects a number with more than 15 digits and with letters', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '1234567890123456');

    expect(complaint()).not.toBeNull();
    expect(button()).toBeNull();

    await user.clear(phoneOf());
    await user.type(phoneOf(), 'abc');

    expect(complaint()).not.toBeNull();
  });

  it('edits the label and the message, encodes the message and never takes an empty label', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '5511912345678');
    await user.clear(labelOf());

    expect(button()?.textContent).toBe('Fale conosco');

    await user.type(labelOf(), 'Chame no zap');
    await user.clear(messageOf());
    await user.type(messageOf(), 'Oi & tudo? #1');

    expect(button()?.textContent).toBe('Chame no zap');
    expect(button()?.getAttribute('href')).toBe(
      'https://wa.me/5511912345678?text=Oi%20%26%20tudo%3F%20%231',
    );

    await user.clear(messageOf());

    expect(button()?.getAttribute('href')).toBe('https://wa.me/5511912345678');
  });

  it('stops at the limits of the label and the message', async () => {
    const user = await turnOn();

    expect(labelOf().maxLength).toBe(40);
    expect(messageOf().maxLength).toBe(300);
    await user.clear(labelOf());
    await user.type(labelOf(), 'x'.repeat(50));

    expect(labelOf().value).toHaveLength(40);
  });

  it('moves the button to the other side and undoes every typed field in one step', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '5511912345678');
    await user.click(screen.getByRole('radio', { name: 'Esquerda' }));

    expect(document.querySelector('.mb-whatsapp')?.getAttribute('data-position')).toBe('left');

    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(document.querySelector('.mb-whatsapp')?.getAttribute('data-position')).toBe('right');
    await user.click(screen.getByRole('button', { name: 'Desfazer' }));

    expect(button()).toBeNull();
  });

  it('keeps the settings when the app is turned off and on again', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '5511912345678');
    await user.click(switchOf());

    expect(button()).toBeNull();

    await user.click(switchOf());

    expect(phoneOf().value).toBe('5511912345678');
    expect(button()).not.toBeNull();
  });

  it('draws a hostile label as text', async () => {
    const user = await turnOn();
    await user.type(phoneOf(), '5511912345678');
    await user.clear(labelOf());
    fireEvent.change(labelOf(), { target: { value: '<img src=x onerror=alert(1)>' } });

    expect(button()?.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(document.querySelector('.mb-whatsapp img')).toBeNull();
  });
});

describe('WhatsApp default texts', () => {
  it.each(LANGUAGES)('are accepted by the schema in %s', (language) => {
    const site = enableSiteWide(defaultSite('Loja', 'pt-BR'), 'whatsapp', whatsappTexts(language));

    expect(site.apps.whatsapp?.enabled).toBe(true);
    expect(siteSchema.safeParse(site).success).toBe(true);
  });
});
