import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';
import { privacyForm } from './privacy-panel.server.ts';

export const privacyHome = (siteId: string | undefined) =>
  `${adminPath(ownedSiteId(siteId))}/privacidade`;

export const privacyAction = (
  run: (
    userId: string,
    siteId: string | undefined,
    form: Awaited<ReturnType<typeof privacyForm>>,
  ) => Promise<Response>,
) =>
  guarded('recent', async ({ request, params }: ActionFunctionArgs, session) =>
    run(session.user.id, params.siteId, await privacyForm(request)),
  );
