import { messageIdSchema } from '@marea/apps-kit';
import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { runMessageAction } from '../admin/messages-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const action = guarded(
  'authenticated',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const { antes, confirm, ...fields }: Record<string, unknown> = Object.fromEntries(
      await request.formData(),
    );
    const result = await runMessageAction(session.user.id, params.siteId, {
      ...fields,
      ...(confirm === 'yes' ? { confirm: true } : {}),
    });
    const cursor = messageIdSchema.safeParse(antes).data;
    const home = adminPath(ownedSiteId(params.siteId));
    if (result.ok && !result.open) return redirect(`${home}?feito=1`);
    const query = new URLSearchParams(result.ok ? { feito: '1' } : { erro: result.error });
    if (cursor) query.set('antes', cursor);
    return redirect(`${home}/mensagens?${query.toString()}`);
  },
);
