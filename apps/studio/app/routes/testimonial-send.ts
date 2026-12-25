import { sendTestimonial } from '../apps/testimonial.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';

export const action = guarded('external', ({ request }) =>
  sendTestimonial(request, {
    env: appEnv(),
    now: Date.now,
    allowLocalhost: import.meta.env.MODE === 'development',
  }),
);
