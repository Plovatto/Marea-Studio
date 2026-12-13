import type { LoaderFunctionArgs } from 'react-router';
import { getAuth } from '../auth/auth.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const loader = guarded('public', ({ request }: LoaderFunctionArgs) =>
  getAuth().handler(request),
);
