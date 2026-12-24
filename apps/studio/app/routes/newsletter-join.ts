import { joinMailingList } from '../apps/newsletter.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const action = guarded('external', ({ request }) =>
  joinMailingList(request, {
    env: appEnv(),
    now: Date.now,
    allowLocalhost: import.meta.env.MODE === 'development',
  }),
);
