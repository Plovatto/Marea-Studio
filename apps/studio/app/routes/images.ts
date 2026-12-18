import { type ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { uploadFromRequest } from '../sites/images.server.ts';

export const action = guarded('authenticated', ({ request, params }: ActionFunctionArgs, session) =>
  uploadFromRequest(request, session.user.id, params.siteId),
);
