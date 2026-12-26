import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { eraseVisitor, privacyForm } from '../admin/privacy-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const action = guarded(
  'recent',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const result = await eraseVisitor(session.user.id, params.siteId, await privacyForm(request));
    const home = `${adminPath(ownedSiteId(params.siteId))}/privacidade`;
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
  },
);
