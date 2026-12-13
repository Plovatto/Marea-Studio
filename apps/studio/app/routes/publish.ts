import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { publishFromRequest } from '../sites/publish.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  publishFromRequest(request, session.user.id, params.siteId ?? ''),
);
