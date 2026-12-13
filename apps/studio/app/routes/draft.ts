import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { saveFromRequest } from '../sites/draft.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  saveFromRequest(request, session.user.id, params.siteId ?? ''),
);
