import { type ActionFunctionArgs } from 'react-router';
import { assistFromRequest } from '../ai/assist.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  assistFromRequest(request, session.user.id, params.siteId),
);
