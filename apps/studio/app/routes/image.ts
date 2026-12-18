import { type LoaderFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { imageFromRequest } from '../sites/images.server.ts';

export const loader = guarded('authenticated', ({ params }: LoaderFunctionArgs, session) =>
  imageFromRequest(session.user.id, params.siteId, params.file),
);
