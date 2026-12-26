import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { exportVisitor } from '../admin/privacy-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const action = guarded(
  'authenticated',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const result = await exportVisitor(
      session.user.id,
      params.siteId,
      Object.fromEntries(await request.formData()),
    );
    if (result instanceof Response) return result;
    return redirect(`${adminPath(ownedSiteId(params.siteId))}/privacidade?erro=${result.error}`);
  },
);
