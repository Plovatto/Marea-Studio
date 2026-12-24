import type { LoaderFunctionArgs } from 'react-router';
import { downloadMailing } from '../admin/mailing-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const loader = guarded('recent', ({ params }: LoaderFunctionArgs, session) =>
  downloadMailing(session.user.id, params.siteId),
);
