import type { LoaderFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { approvedTestimonialsOf } from '../sites/approved-testimonials.server.ts';

export const loader = guarded('authenticated', async ({ params }: LoaderFunctionArgs, session) =>
  Response.json(await approvedTestimonialsOf(session.user.id, params.siteId), {
    headers: { 'cache-control': 'no-store' },
  }),
);
