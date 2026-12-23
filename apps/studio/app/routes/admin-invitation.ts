import { adminPath } from '@marea/schema';
import { redirect, type LoaderFunctionArgs } from 'react-router';
import { acceptInvitation } from '../admin/team.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const loader = guarded(
  'authenticated',
  async ({ request, params }: LoaderFunctionArgs, session) => {
    const siteId = await acceptInvitation(request, session.user, params.invitationId ?? '');
    return redirect(adminPath(siteId));
  },
);
