import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { eraseVisitor } from '../admin/privacy-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const action = guarded(
  'recent',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const result = await eraseVisitor(
      session.user.id,
      params.siteId,
      Object.fromEntries(await request.formData()),
    );
    const home = `${adminPath(ownedSiteId(params.siteId))}/privacidade`;
    return redirect(result.ok ? `${home}?feito=1` : `${home}?erro=${result.error}`);
  },
);
