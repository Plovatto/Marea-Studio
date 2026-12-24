import { sendContact } from '../apps/contact.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const action = guarded('external', ({ request }) =>
  sendContact(request, {
    env: appEnv(),
    now: Date.now,
    allowLocalhost: import.meta.env.MODE === 'development',
  }),
);
