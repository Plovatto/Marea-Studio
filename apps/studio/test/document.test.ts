import { describe, expect, it } from 'vitest';
import worker from '../workers/app.ts';
import { warmUpApp } from './setup.ts';

warmUpApp();

describe('page document', () => {
  it('loads the client scripts', async () => {
    const response = await worker.fetch(new Request('https://studio.test/missing'));
    const html = await response.text();

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<script');
  });

  it('writes the saved interface theme on the html element', async () => {
    const request = (cookie: string) =>
      worker.fetch(new Request('https://studio.test/entrar', { headers: { cookie } }));

    expect(await (await request('__Host-marea.theme=dark')).text()).toContain('data-theme="dark"');
    expect(await (await request('__Host-marea.theme=neon')).text()).not.toContain('data-theme');
  });
});
