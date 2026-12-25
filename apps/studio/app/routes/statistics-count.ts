import { countStatistics } from '../apps/statistics.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const action = guarded('external', ({ request }) =>
  countStatistics(request, {
    env: appEnv(),
    now: Date.now,
    allowLocalhost: import.meta.env.MODE === 'development',
  }),
);
