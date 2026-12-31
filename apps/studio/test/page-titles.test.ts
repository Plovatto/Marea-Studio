import { describe, expect, it } from 'vitest';
import { createOwnedSite as owner, get, withApp } from './setup.ts';

withApp();

const titleOf = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1];

describe('page titles and the editor loading state', () => {
  it('gives the sign-in page a translated title', async () => {
    expect(titleOf(await (await get('/entrar')).text())).toBe('Sign in · Marea Studio');
  });

  it.each([
    ['/', 'My sites'],
    ['/editar/:id', 'Edit site'],
    ['/editar/:id/comecar', 'Get started'],
    ['/editar/:id/equipe', 'Team'],
    ['/editar/:id/dominios', 'Custom domain'],
    ['/editar/:id/asaas', 'Asaas account'],
    ['/ia/chave', 'AI key'],
    ['/admin/:id', 'Customer panel'],
  ])('gives %s the title %s', async (path, title) => {
    const { cookie, id } = await owner();
    const html = await (await get(path.replace(':id', id), cookie)).text();

    expect(titleOf(html)).toBe(`${title} · Marea Studio`);
  });

  it('renders a translated loading message instead of an empty editor before the script runs', async () => {
    const { cookie, id } = await owner();
    const html = await (await get(`/editar/${id}`, cookie)).text();

    expect(html).toContain('Opening the editor…');
  });
});
