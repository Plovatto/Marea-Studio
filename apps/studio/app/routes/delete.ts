import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { deleteFromRequest } from '../sites/delete.server.ts';

export const action = guarded('recent', ({ request, params }: ActionFunctionArgs, session) =>
  deleteFromRequest(request, session.user.id, params.siteId),
);
