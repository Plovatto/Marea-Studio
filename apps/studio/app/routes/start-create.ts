import { type ActionFunctionArgs } from 'react-router';
import { startFromRequest } from '../ai/start.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  startFromRequest(request, session.user.id, params.siteId),
);
