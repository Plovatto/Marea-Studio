import type { HttpClient } from '@marea/http';
import { describe, expect, it, vi } from 'vitest';
import {
  contactNoticeEmail,
  createDevSender,
  createResendSender,
  loginCodeEmail,
} from '../src/index.ts';

const message = { to: 'ana@example.com', subject: 'Code', text: '123456' };

describe('login code e-mail', () => {
  it.each([
    'pt-BR',
    'en',
    'es',
    'fr',
    'de',
    'it',
    'nl',
    'pl',
    'tr',
    'ja',
    'ko',
    'zh-Hans',
  ] as const)('renders the code in %s', (locale) => {
    const email = loginCodeEmail(locale, '123456');

    expect(email.subject.length).toBeGreaterThan(0);
    expect(email.text).toContain('123456');
  });
});

describe('resend sender', () => {
  it('posts the message with the api key', async () => {
    const http = vi.fn<HttpClient>(() => Promise.resolve(new Response('{}')));

    await createResendSender({ apiKey: 'key', from: 'from@example.com', http })(message);

    const [url, init] = http.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer key');
    expect(JSON.parse(init?.body as string)).toEqual({
      from: 'from@example.com',
      ...message,
    });
  });

  it('fails with the status only', async () => {
    const http = () => Promise.resolve(new Response('ana@example.com', { status: 422 }));
    const send = createResendSender({ apiKey: 'key', from: 'from@example.com', http });

    await expect(send(message)).rejects.toThrow(/^e-mail provider answered 422$/);
  });
});

describe('dev sender', () => {
  it('shows the text without the address', async () => {
    const log = vi.fn();

    await createDevSender(log)(message);

    expect(log).toHaveBeenCalledWith('[dev e-mail] 123456');
  });
});

describe('contact notice e-mail', () => {
  it.each([
    'pt-BR',
    'en',
    'es',
    'fr',
    'de',
    'it',
    'nl',
    'pl',
    'tr',
    'ja',
    'ko',
    'zh-Hans',
  ] as const)('carries the site, the count and the link in %s, and no message', (locale) => {
    const email = contactNoticeEmail(locale, {
      site: 'Loja da Ana',
      count: 3,
      url: 'https://studio.test/admin/x/mensagens',
    });

    expect(email.subject).toContain('Loja da Ana');
    expect(email.text).toContain('3');
    expect(email.text).toContain('https://studio.test/admin/x/mensagens');
  });
});
