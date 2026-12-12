import { describe, expect, it } from 'vitest';
import worker from '../workers/app.ts';

describe('page document', () => {
  it('loads the client scripts', async () => {
    const response = await worker.fetch(new Request('https://studio.test/missing'));
    const html = await response.text();

    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<script');
  });
});
