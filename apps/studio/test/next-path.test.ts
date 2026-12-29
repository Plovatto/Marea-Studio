import { describe, expect, it } from 'vitest';
import { returnPathFor, safeNext } from '../app/auth/next.server.ts';

const SITE = '01890000-0000-7000-8000-000000000001';

describe('where a sign-in may return to', () => {
  it.each([
    `/admin/convite/abc_DEF-123`,
    `/admin/${SITE}/lista/baixar`,
    `/admin/${SITE}/lista`,
    `/admin/${SITE}/assinantes`,
    `/admin/${SITE}/mensagens`,
    `/admin/${SITE}/depoimentos`,
    `/admin/${SITE}/agenda`,
    `/editar/${SITE}/equipe`,
  ])('allows %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it('sends the panel action back to the subscriber list, never to the action', () => {
    expect(returnPathFor(`/admin/${SITE}/acao`)).toBe(`/admin/${SITE}/assinantes`);
    expect(safeNext(`/admin/${SITE}/acao`)).toBeNull();
  });

  it('sends the mailing list action back to the list, never to the action', () => {
    expect(returnPathFor(`/admin/${SITE}/lista/acao`)).toBe(`/admin/${SITE}/lista`);
  });

  it.each(['mensagens', 'depoimentos', 'agenda'])(
    'sends the %s action back to its panel, never to the action',
    (panel) => {
      expect(returnPathFor(`/admin/${SITE}/${panel}/acao`)).toBe(`/admin/${SITE}/${panel}`);
      expect(safeNext(`/admin/${SITE}/${panel}/acao`)).toBeNull();
    },
  );

  it.each([
    `/admin/${SITE}/acao/`,
    `/admin/${SITE}/acao?x=1`,
    `/admin/${SITE}/mensagens/acao/`,
    `/admin/${SITE}/lista/acao/`,
    '/admin/not-a-site/acao',
    '/admin/0189ABCD-0000-7000-8000-000000000001/acao',
    `//evil.test/admin/${SITE}/acao`,
    `/editar/${SITE}/equipe/`,
    `/editar/${SITE}/dominios`,
    `/editar/${SITE}`,
    '/editar/not-a-site/equipe',
    `https://evil.test/editar/${SITE}/equipe`,
  ])('refuses the near miss %s', (path) => {
    expect(returnPathFor(path)).toBeNull();
  });

  it.each([
    '/',
    '/admin',
    `/admin/${SITE}`,
    `/admin/${SITE}/lista/`,
    `/admin/${SITE}/lista/acao`,
    `/admin/${SITE}/lista?x=1`,
    `/admin/${SITE}/lista/baixar/`,
    `/admin/${SITE}/lista/baixar?x=1`,
    `/admin/${SITE}/mensagens/baixar`,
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
