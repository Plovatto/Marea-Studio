import { describe, expect, it } from 'vitest';
import { returnPathFor, safeNext } from '../app/auth/next.server.ts';
import { SITE_ID } from './shared-kit.ts';

describe('where a sign-in may return to', () => {
  it.each([
    `/admin/convite/abc_DEF-123`,
    `/admin/${SITE_ID}/lista/baixar`,
    `/admin/${SITE_ID}/lista`,
    `/admin/${SITE_ID}/assinantes`,
    `/admin/${SITE_ID}/mensagens`,
    `/admin/${SITE_ID}/depoimentos`,
    `/admin/${SITE_ID}/agenda`,
    `/admin/${SITE_ID}/privacidade`,
    `/editar/${SITE_ID}/equipe`,
  ])('allows %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it('sends the panel action back to the subscriber list, never to the action', () => {
    expect(returnPathFor(`/admin/${SITE_ID}/acao`)).toBe(`/admin/${SITE_ID}/assinantes`);
    expect(safeNext(`/admin/${SITE_ID}/acao`)).toBeNull();
  });

  it('sends the mailing list action back to the list, never to the action', () => {
    expect(returnPathFor(`/admin/${SITE_ID}/lista/acao`)).toBe(`/admin/${SITE_ID}/lista`);
  });

  it.each(['mensagens', 'depoimentos', 'agenda'])(
    'sends the %s action back to its panel, never to the action',
    (panel) => {
      expect(returnPathFor(`/admin/${SITE_ID}/${panel}/acao`)).toBe(`/admin/${SITE_ID}/${panel}`);
      expect(safeNext(`/admin/${SITE_ID}/${panel}/acao`)).toBeNull();
    },
  );

  it.each([
    `/admin/${SITE_ID}/acao/`,
    `/admin/${SITE_ID}/acao?x=1`,
    `/admin/${SITE_ID}/mensagens/acao/`,
    `/admin/${SITE_ID}/lista/acao/`,
    '/admin/not-a-site/acao',
    '/admin/0189ABCD-0000-7000-8000-000000000001/acao',
    `//evil.test/admin/${SITE_ID}/acao`,
    `/editar/${SITE_ID}/equipe/`,
    `/editar/${SITE_ID}/dominios`,
    `/editar/${SITE_ID}`,
    '/editar/not-a-site/equipe',
    `https://evil.test/editar/${SITE_ID}/equipe`,
  ])('refuses the near miss %s', (path) => {
    expect(returnPathFor(path)).toBeNull();
  });

  it.each([
    '/',
    '/admin',
    `/admin/${SITE_ID}`,
    `/admin/${SITE_ID}/lista/`,
    `/admin/${SITE_ID}/lista/acao`,
    `/admin/${SITE_ID}/lista?x=1`,
    `/admin/${SITE_ID}/lista/baixar/`,
    `/admin/${SITE_ID}/lista/baixar?x=1`,
    `/admin/${SITE_ID}/mensagens/baixar`,
    `/admin/${SITE_ID}/privacidade/apagar`,
    `/admin/${SITE_ID}/privacidade/`,
    '/admin/not-a-site/lista/baixar',
    '/admin/0189ABCD-0000-7000-8000-000000000001/lista/baixar',
    `//evil.test/admin/${SITE_ID}/lista/baixar`,
    `https://evil.test/admin/${SITE_ID}/lista/baixar`,
    '/admin/convite/',
    null,
    undefined,
    '',
  ])('refuses %s', (path) => {
    expect(safeNext(path)).toBeNull();
  });
});
