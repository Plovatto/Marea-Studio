import { redirect } from 'react-router';
import { privacyAction, privacyHome } from '../admin/privacy-action.server.ts';
import { eraseVisitor } from '../admin/privacy-panel.server.ts';

export const action = privacyAction(async (userId, siteId, form) => {
  const result = await eraseVisitor(userId, siteId, form);
  const home = privacyHome(siteId);
  if (!result.ok) return redirect(`${home}?erro=${result.error}`);
  const query = new URLSearchParams({
    feito: '1',
    apagados: String(result.deleted),
    mantidos: String(result.kept),
    depoimentos: String(result.testimonials),
    assinantes: String(result.subscribers),
    ...(result.more ? { mais: '1' } : {}),
  });
  return redirect(`${home}?${query.toString()}`);
});
