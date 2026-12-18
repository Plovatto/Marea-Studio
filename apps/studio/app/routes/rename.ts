import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { renameFromRequest } from '../sites/rename.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  renameFromRequest(request, session.user.id, params.siteId),
);
