import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { unpublishFromRequest } from '../sites/unpublish.server.ts';

export const action = guarded('recent', ({ request, params }: ActionFunctionArgs, session) =>
  unpublishFromRequest(request, session.user.id, params.siteId),
);
