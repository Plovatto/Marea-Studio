import { messageIdSchema } from '@marea/apps-kit';
import type { ErrorCode } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { guarded } from '../auth/guard.server.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

type ActionResult = { ok: true; open: boolean } | { ok: false; error: ErrorCode };

type RunAction = (
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) => Promise<ActionResult>;

export const moduleActionRoute = (page: string, run: RunAction) =>
  guarded('authenticated', async ({ request, params }: ActionFunctionArgs, session) => {
    const { antes, confirm, live, ...fields }: Record<string, unknown> = Object.fromEntries(
      await request.formData(),
    );
    const result = await run(session.user.id, params.siteId, {
      ...fields,
      ...(confirm === 'yes' ? { confirm: true } : {}),
      ...(live === 'yes' ? { live: true } : {}),
    });
    const cursor = messageIdSchema.safeParse(antes).data;
    const home = adminPath(ownedSiteId(params.siteId));
    if (result.ok && !result.open) return redirect(`${home}?feito=1`);
    const query = new URLSearchParams(result.ok ? { feito: '1' } : { erro: result.error });
    if (cursor) query.set('antes', cursor);
    return redirect(`${home}/${page}?${query.toString()}`);
  });
