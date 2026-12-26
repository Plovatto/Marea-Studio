import { env } from 'cloudflare:workers';
import { warmUpWorker } from '@marea/worker-kit/testing';
import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { hasCheckFrame, sitePage, translatedPage } from '../app/page/documents.ts';
import worker from '../workers/app.ts';

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

warmUpWorker(worker);

const STUDIO = 'https://marea-studio.plovatto.dev';
const plansConfig = {
  sectionId: 'pricing0001',
  billing: { cycle: 'mensal', annualDiscount: 0 },
  trial: { on: false },
  rules: { reminder: true, selfCancel: true, planChange: true },
};
const withPlans = (enabled: boolean) =>
  JSON.stringify({ ...example, apps: { plans: { enabled, config: plansConfig } } });

async function publish(slug: string, json: string) {
  await SITE_HOSTS.put(`host:${slug}.plovatto.dev`, `id-${slug}`);
  await BUCKET.put(`sites/id-${slug}/published.json`, json);
}

const visit = (slug: string, method = 'GET', headers: Record<string, string> = {}) =>
  worker.fetch(new Request(`https://${slug}.plovatto.dev/`, { method, headers }));

const directive = (response: Response, name: string) =>
  (response.headers.get('content-security-policy') ?? '')
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `));

describe('visitor check on published pages', () => {
  it('points a page with the plans app to the frame of its own site and opens the CSP for it', async () => {
    await publish('complanos', withPlans(true));
    const response = await visit('complanos');
    const html = await response.text();

    expect(html).toContain(`<meta name="marea-check" content="${STUDIO}/verificar/id-complanos">`);
    expect(directive(response, 'frame-src')).toBe(`frame-src ${STUDIO}`);
    expect(directive(response, 'connect-src')).toBe(`connect-src 'self' ${STUDIO}`);
    expect(directive(response, 'script-src')).toBe("script-src 'self'");
    expect(directive(response, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(response.headers.get('x-mb-check')).toBeNull();
    expect(html).not.toContain('challenges.cloudflare.com');
  });

  it.each([
    ['the plans app is off', true],
    ['there is no app', false],
  ])('keeps the strict CSP and adds no frame when %s', async (_label, hasConfig) => {
    const slug = hasConfig ? 'semplanos' : 'semapps';
    await publish(slug, hasConfig ? withPlans(false) : JSON.stringify(example));
    const response = await visit(slug);
    const html = await response.text();

    expect(html).not.toContain('marea-check');
    expect(directive(response, 'frame-src')).toBeUndefined();
    expect(directive(response, 'connect-src')).toBe("connect-src 'self'");
    expect(response.headers.get('x-mb-check')).toBeNull();
  });

  it.each([
    ['on', true],
    ['off', false],
  ])('opens the frame for the contact form app only while it is %s', async (_label, enabled) => {
    const slug = enabled ? 'comcontato' : 'semcontato';
    const contact = { enabled, config: { sectionId: 'contactsec01', notify: true } };
    await publish(slug, JSON.stringify({ ...example, apps: { contact_form: contact } }));

    const response = await visit(slug);
    const html = await response.text();

    expect(html.includes('marea-check')).toBe(enabled);
    expect(directive(response, 'frame-src')).toBe(enabled ? `frame-src ${STUDIO}` : undefined);
    expect(directive(response, 'connect-src')).toBe(
      enabled ? `connect-src 'self' ${STUDIO}` : "connect-src 'self'",
    );
  });

  it.each([
    ['on', true],
    ['off', false],
  ])('lets a page with only the statistics app %s reach the studio', async (_label, enabled) => {
    const slug = enabled ? 'comnumeros' : 'semnumeros';
    await publish(
      slug,
      JSON.stringify({ ...example, apps: { statistics: { enabled, config: {} } } }),
    );

    const response = await visit(slug);
    const html = await response.text();

    expect(html.includes(`content="${STUDIO}/verificar/id-${slug}"`)).toBe(enabled);
    expect(directive(response, 'connect-src')).toBe(
      enabled ? `connect-src 'self' ${STUDIO}` : "connect-src 'self'",
    );
  });

  it('ignores internal headers sent by the visitor', async () => {
    await publish('semplanos2', JSON.stringify(example));
    const response = await visit('semplanos2', 'GET', {
      'x-mb-check': '1',
      'x-marea-frame-ancestor': 'https://evil.test',
    });

    expect(directive(response, 'frame-src')).toBeUndefined();
    expect(directive(response, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });

  it('keeps the same policy on HEAD and on a conditional request', async () => {
    await publish('cabeca', withPlans(true));
    const etag = (await visit('cabeca')).headers.get('etag') ?? '';
    const head = await visit('cabeca', 'HEAD');
    const conditional = await visit('cabeca', 'GET', { 'if-none-match': etag });

    expect(directive(head, 'frame-src')).toBe(`frame-src ${STUDIO}`);
    expect(conditional.status).toBe(304);
    expect(directive(conditional, 'frame-src')).toBe(`frame-src ${STUDIO}`);
    expect(conditional.headers.get('x-mb-check')).toBeNull();
  });

  it('does not let a hostile title or text forge the marker', () => {
    const hostile = '<meta name="marea-check" content="https://evil.test/verificar/x">';
    const json = JSON.stringify({
      ...example,
      meta: { ...example.meta, title: hostile, description: hostile },
    });

    expect(
      hasCheckFrame(sitePage(json, 'loja.plovatto.dev', undefined, `${STUDIO}/verificar/x`)),
    ).toBe(false);
  });

  it('adds the frame to translated pages of a site with the plans app too', () => {
    const languages = { main: 'pt-BR', position: 'top', public: ['en'] } as const;
    const html = translatedPage(
      withPlans(true),
      'loja.plovatto.dev',
      languages,
      `${STUDIO}/verificar/x`,
    );

    expect(hasCheckFrame(html)).toBe(true);
    expect(hasCheckFrame(translatedPage(withPlans(true), 'loja.plovatto.dev', languages))).toBe(
      false,
    );
  });
});
