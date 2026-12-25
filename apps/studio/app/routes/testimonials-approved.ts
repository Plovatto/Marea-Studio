import { idSchema, LIMITS } from '@marea/schema';
import type { LoaderFunctionArgs } from 'react-router';
import { z } from 'zod';
import { guarded } from '../auth/guard.server.ts';
import { approvedTestimonialsOf } from '../sites/approved-testimonials.server.ts';

const addedIds = z.array(idSchema).max(LIMITS.testimonials);

export const loader = guarded(
  'authenticated',
  async ({ params, request }: LoaderFunctionArgs, session) => {
    const asked = new URL(request.url).searchParams.get('ja');
    const added = addedIds.safeParse(asked ? asked.split(',') : []);
    if (!added.success) return Response.json({ error: 'request.invalid' }, { status: 400 });
    const answer = await approvedTestimonialsOf(session.user.id, params.siteId, added.data);
    return Response.json(answer, { headers: { 'cache-control': 'no-store' } });
  },
);
