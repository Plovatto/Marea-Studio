import { type LoaderFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { slugProblem } from '../sites/sites.server.ts';

export const loader = guarded('authenticated', async ({ request }: LoaderFunctionArgs, session) => {
  const slug = new URL(request.url).searchParams.get('slug') ?? '';
  return { slug, error: (await slugProblem(session.user.id, slug)) ?? null };
});
