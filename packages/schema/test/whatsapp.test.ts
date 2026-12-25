import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  acceptAnswer,
  cleanTypedPhone,
  collectFields,
  isSiteWideApp,
  languagePage,
  phoneDigits,
  siteSchema,
  sourceHashOf,
  translatedSite,
  whatsappChatLink,
  whatsappLink,
  type WhatsappConfig,
} from '../src/index.ts';
import { englishOf } from './translation-fixture.ts';

const base = siteSchema.parse(example);

const config = (patch: Partial<WhatsappConfig> = {}): WhatsappConfig => ({
  phone: '5511912345678',
  label: 'Fale conosco',
  message: 'Olá! Vim pelo site.',
  position: 'right',
  ...patch,
});

const withWhatsapp = (patch: Record<string, unknown> = {}, enabled = true) => ({
  ...base,
  apps: { whatsapp: { enabled, config: { ...config(), ...patch } } },
});

const accepted = (apps: unknown) => siteSchema.safeParse({ ...base, apps }).success;

describe('whatsapp app in the site', () => {
  it('is a site-wide app, not hosted by a section', () => {
    expect(isSiteWideApp('whatsapp')).toBe(true);
    expect(isSiteWideApp('plans')).toBe(false);
    expect(isSiteWideApp('translation')).toBe(false);
  });

  it('accepts it on, and off with the config kept', () => {
    expect(siteSchema.safeParse(withWhatsapp()).success).toBe(true);
    expect(siteSchema.safeParse(withWhatsapp({}, false)).success).toBe(true);
  });

  it('accepts a number not set yet and an empty message', () => {
    expect(siteSchema.safeParse(withWhatsapp({ phone: '', message: '' })).success).toBe(true);
  });

  it.each([
    '1234567',
    '1234567890123456',
    '0551191234567',
    '+5511912345678',
    '55 11 91234 5678',
    '5511-91234-5678',
    '55119123456a',
    '５５１１９１２３４５６７８',
  ])('refuses the number %s', (phone) => {
    expect(siteSchema.safeParse(withWhatsapp({ phone })).success).toBe(false);
  });

  it.each([
    ['label empty', { label: '' }],
    ['label blank', { label: '   ' }],
    ['label too long', { label: 'x'.repeat(41) }],
    ['label with a line break', { label: 'a\nb' }],
    ['message too long', { message: 'y'.repeat(301) }],
    ['position outside the set', { position: 'center' }],
    ['unknown field', { color: '#fff' }],
    ['number as a number', { phone: 5511912345678 }],
  ])('refuses %s', (_name, patch) => {
    expect(siteSchema.safeParse(withWhatsapp(patch)).success).toBe(false);
  });

  it('keeps a message with line breaks, emoji and accents within the limit', () => {
    const message = `Olá, tudo bem?\n${'😀'.repeat(285)}`;

    expect(siteSchema.safeParse(withWhatsapp({ message })).success).toBe(true);
    expect(
      siteSchema.safeParse(withWhatsapp({ message: `${message}${'😀'.repeat(2)}` })).success,
    ).toBe(false);
  });

  it('refuses a missing config and an entry without enabled', () => {
    expect(accepted({ whatsapp: { enabled: true } })).toBe(false);
    expect(accepted({ whatsapp: { config: config() } })).toBe(false);
  });
});

describe('whatsappLink', () => {
  it('builds the wa.me link from the digits and the encoded message', () => {
    expect(whatsappLink(config())).toBe(
      'https://wa.me/5511912345678?text=Ol%C3%A1!%20Vim%20pelo%20site.',
    );
  });

  it('leaves out the text when the message is empty', () => {
    expect(whatsappLink(config({ message: '' }))).toBe('https://wa.me/5511912345678');
  });

  it('encodes every character that could end the parameter or the URL', () => {
    const link = whatsappLink(config({ message: 'a&b=c#d?e/f\ng"<script>' })) ?? '';

    expect(link).toBe('https://wa.me/5511912345678?text=a%26b%3Dc%23d%3Fe%2Ff%0Ag%22%3Cscript%3E');
    expect(URL.parse(link)?.host).toBe('wa.me');
  });

  it('has no link without a valid number', () => {
    expect(whatsappLink(config({ phone: '' }))).toBeUndefined();
    expect(whatsappLink(config({ phone: '123' }))).toBeUndefined();
    expect(whatsappLink(config({ phone: '55119/../x' }))).toBeUndefined();
  });
});

describe('whatsappChatLink', () => {
  it('keeps only the digits of what a guest typed', () => {
    expect(whatsappChatLink('+55 (11) 91234-5678')).toBe('https://wa.me/5511912345678');
  });

  it('encodes the message and never lets typed text reach the address', () => {
    const link = whatsappChatLink('+55 11 91234-5678', 'Oi, Ana & "Zé" <b>?#/\n') ?? '';

    expect(link.startsWith('https://wa.me/5511912345678?text=')).toBe(true);
    expect(link.slice(link.indexOf('?text=') + '?text='.length)).toMatch(/^[\w%.!~*'()-]*$/u);
    expect(URL.parse(link)?.host).toBe('wa.me');
    expect(URL.parse(link)?.searchParams.get('text')).toBe('Oi, Ana & "Zé" <b>?#/\n');
  });

  it.each(['', '123', '0123456789', 'javascript:alert(1)', 'a@b.co', '+1234567', '1'.repeat(16)])(
    'has no link for %j',
    (typed) => {
      expect(whatsappChatLink(typed, 'Oi')).toBeUndefined();
    },
  );

  it('accepts the shortest and the longest valid numbers', () => {
    expect(whatsappChatLink('12345678')).toBe('https://wa.me/12345678');
    expect(whatsappChatLink('1'.repeat(15))).toBe(`https://wa.me/${'1'.repeat(15)}`);
  });
});

describe('phoneDigits', () => {
  it('keeps only digits from what a person types or pastes', () => {
    expect(phoneDigits('+55 (11) 91234-5678')).toBe('5511912345678');
    expect(phoneDigits('')).toBe('');
    expect(phoneDigits('abc')).toBe('');
  });
});

describe('cleanTypedPhone', () => {
  it('drops invisible marks and turns odd spaces and hyphens into plain ones', () => {
    expect(cleanTypedPhone('\u200E+55\u00A011\u2011 91234\u20135678\u200F')).toBe(
      '+55 11- 91234-5678',
    );
    expect(cleanTypedPhone('  (11) 91234-5678 ')).toBe('(11) 91234-5678');
    expect(cleanTypedPhone('')).toBe('');
  });

  it('keeps letters, so a bad paste is still refused', () => {
    expect(cleanTypedPhone('11 9123x')).toBe('11 9123x');
  });
});

describe('whatsapp texts in the translation core', () => {
  const site = englishOf(siteSchema.parse(withWhatsapp()), withWhatsapp().apps);
  const entry = (source: string, text: string) => ({
    text,
    sourceHash: sourceHashOf(source),
    status: 'translated' as const,
  });

  it('collects the label and the message only while the app is on', () => {
    const ids = collectFields(site, []).map((field) => field.id);

    expect(ids).toContain('apps.whatsapp.config.label');
    expect(ids).toContain('apps.whatsapp.config.message');
    const off = {
      ...site,
      apps: { ...site.apps, whatsapp: { ...site.apps.whatsapp, enabled: false } },
    };
    const offIds = collectFields(siteSchema.parse(off), []).map((field) => field.id);

    expect(offIds.some((id) => id.startsWith('apps.'))).toBe(false);
  });

  it('skips an empty message and never collects the number', () => {
    const empty = siteSchema.parse({
      ...site,
      apps: { ...site.apps, whatsapp: { enabled: true, config: config({ message: '' }) } },
    });
    const fields = collectFields(empty, []);

    expect(fields.some((field) => field.id === 'apps.whatsapp.config.message')).toBe(false);
    expect(fields.some((field) => field.text.includes('5511912345678'))).toBe(false);
  });

  it('writes the translated texts into the language page and keeps the number', () => {
    const translated = siteSchema.parse({
      ...site,
      translations: {
        en: {
          'apps.whatsapp.config.label': entry('Fale conosco', 'Talk to us'),
          'apps.whatsapp.config.message': entry('Olá! Vim pelo site.', 'Hi! I found you online.'),
        },
      },
    });

    const english = languagePage(translated, 'en');

    expect(english.apps.whatsapp?.config).toEqual(
      config({ label: 'Talk to us', message: 'Hi! I found you online.' }),
    );
    expect(english.apps.translation).toBeUndefined();
    expect(translatedSite(translated, 'en').apps.whatsapp?.config.phone).toBe('5511912345678');
  });

  it('carries the limit of each field, so a translation cannot outgrow the button', () => {
    const fields = collectFields(site, []).filter((field) => field.id.startsWith('apps.'));

    expect(fields.map((field) => [field.id, field.max])).toEqual([
      ['apps.whatsapp.config.label', 40],
      ['apps.whatsapp.config.message', 300],
    ]);
    expect(collectFields(site, []).find((field) => field.id === 'meta.title')?.max).toBeUndefined();
  });

  it('refuses a translated label over 40 characters and a message over 300', () => {
    const fields = collectFields(site, []).filter((field) => field.id.startsWith('apps.'));
    const answer = (label: string, message: string) =>
      acceptAnswer(
        fields,
        JSON.stringify({
          'apps.whatsapp.config.label': label,
          'apps.whatsapp.config.message': message,
        }),
        [],
      );

    expect(answer('x'.repeat(40), 'y'.repeat(300))?.rejected).toEqual([]);
    expect(answer('x'.repeat(41), 'y'.repeat(300))?.rejected).toEqual([
      'apps.whatsapp.config.label',
    ]);
    expect(answer('x'.repeat(40), 'y'.repeat(301))?.rejected).toEqual([
      'apps.whatsapp.config.message',
    ]);
  });

  it('leaves the original untouched when the entry is stale', () => {
    const stale = siteSchema.parse({
      ...site,
      translations: { en: { 'apps.whatsapp.config.label': entry('Another text', 'Talk to us') } },
    });

    expect(languagePage(stale, 'en').apps.whatsapp?.config.label).toBe('Fale conosco');
  });
});
