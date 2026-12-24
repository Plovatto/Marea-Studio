import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';
import { assistantFromRequest, assistantState } from '../admin/assistant.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  assistantState(session.user.id, params.siteId),
);

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  assistantFromRequest(request, session.user.id, params.siteId),
);
