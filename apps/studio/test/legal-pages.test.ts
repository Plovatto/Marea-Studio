import { describe, expect, it } from 'vitest';
import { get, withApp } from './setup.ts';

withApp();

describe('terms of use and privacy pages', () => {
  it('are public and show the document with the contact section', async () => {
    const terms = await get('/termos');
    const privacy = await get('/privacidade');
    const termsHtml = await terms.text();
    const privacyHtml = await privacy.text();

    expect(terms.status).toBe(200);
    expect(privacy.status).toBe(200);
    expect(termsHtml).toContain('<h1');
    expect(termsHtml).toContain('Terms of use');
    expect(termsHtml).toContain('Contact e-mail');
    expect(privacyHtml).toContain('Privacy policy');
    expect(privacyHtml).toContain('Contact e-mail');
  });

  it('state the retention periods of the jobs and the use of data by the free Gemini plan', async () => {
    const html = await (await get('/privacidade')).text();

    expect(html).toContain('Contact messages are kept for 180 days');
    expect(html).toContain('Visit statistics are kept for 190 days');
    expect(html).toContain('Gemini');
  });

  it('follow the language of the browser', async () => {
    const html = await (await get('/privacidade', '', 'pt-BR')).text();

    expect(html).toContain('Política de privacidade');
    expect(html).toContain('As mensagens de contato ficam 180 dias');
  });

  it('are linked from the sign-in page', async () => {
    const html = await (await get('/entrar')).text();

    expect(html).toContain('href="/termos"');
    expect(html).toContain('href="/privacidade"');
  });
});
