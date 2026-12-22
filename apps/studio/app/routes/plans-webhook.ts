import { receiveAsaasEvent } from '../apps/asaas-webhook.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import type { Route } from './+types/plans-webhook';

export const action = guarded('external', ({ request, params }: Route.ActionArgs) =>
  receiveAsaasEvent(request, params.siteId, { env: appEnv(), now: Date.now }),
);
