import { subscribe } from '../apps/subscribe.server.ts';
import { masterKey } from '../auth/master-key.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const action = guarded('external', ({ request }) =>
  subscribe(request, {
    env: appEnv(),
    masterKey: masterKey(),
    now: Date.now,
    allowLocalhost: import.meta.env.MODE === 'development',
  }),
);
