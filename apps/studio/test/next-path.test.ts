import { describe, expect, it } from 'vitest';
import { safeNext } from '../app/auth/next.server.ts';

const SITE = '01890000-0000-7000-8000-000000000001';

describe('where a sign-in may return to', () => {
  it.each([
    `/admin/convite/abc_DEF-123`,
    `/admin/${SITE}/lista/baixar`,
    `/admin/${SITE}/privacidade`,
  ])('allows %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    '/',
    '/admin',
    `/admin/${SITE}`,
    `/admin/${SITE}/lista`,
    `/admin/${SITE}/lista/baixar/`,
    `/admin/${SITE}/lista/baixar?x=1`,
    `/admin/${SITE}/mensagens/baixar`,
    `/admin/${SITE}/privacidade/apagar`,
    `/admin/${SITE}/privacidade/`,
    '/admin/not-a-site/lista/baixar',
    '/admin/0189ABCD-0000-7000-8000-000000000001/lista/baixar',
    `//evil.test/admin/${SITE}/lista/baixar`,
    `https://evil.test/admin/${SITE}/lista/baixar`,
    '/admin/convite/',
    null,
    undefined,
    '',
  ])('refuses %s', (path) => {
    expect(safeNext(path)).toBeNull();
  });
});
