import { type LoaderFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { imageFromRequest } from '../sites/images.server.ts';

export const loader = guarded('authenticated', ({ request, params }: LoaderFunctionArgs, session) =>
  imageFromRequest(request, session.user.id, params.siteId, params.file),
);
