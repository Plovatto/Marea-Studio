import { messageIdSchema } from '@marea/apps-kit';
import type { ErrorCode } from '@marea/i18n';
import { adminPath, LIMITS } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import type { z } from 'zod';
import { guarded, requireRecent, type Access } from '../auth/guard.server.ts';
import { readFormUpTo } from '../lib/read-form.ts';
import { ownedSiteId } from '../sites/json.server.ts';

export const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

type ActionResult = { ok: true; open: boolean } | { ok: false; error: ErrorCode };

type RunAction = (
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) => Promise<ActionResult>;

export const isAnyOf =
  (...actions: string[]) =>
  (fields: Record<string, unknown>) =>
    typeof fields.action === 'string' && actions.includes(fields.action);

const CURSOR = { antes: messageIdSchema } as const;

export const moduleActionRoute = (
  page: string,
  run: RunAction,
  kept: Readonly<Record<string, z.ZodType<string>>> = CURSOR,
  access: Exclude<Access, 'public' | 'external'> = 'authenticated',
  destructive: (fields: Record<string, unknown>) => boolean = () => false,
) =>
  guarded(access, async ({ request, params }: ActionFunctionArgs, session) => {
    const submitted = await readFormUpTo(request, LIMITS.panelFormBytes);
    const home = adminPath(ownedSiteId(params.siteId));
    if (!submitted) return redirect(`${home}/${page}?erro=request.invalid`);
    const { confirm, live, ...rest }: Record<string, unknown> = submitted;
    if (destructive(submitted)) requireRecent(request, session);
    const keptNames = Object.keys(kept);
    const fields = Object.fromEntries(
      Object.entries(rest).filter(([name]) => !keptNames.includes(name)),
    );
    const result = await run(session.user.id, params.siteId, {
      ...fields,
      ...(confirm === 'yes' ? { confirm: true } : {}),
      ...(live === 'yes' ? { live: true } : {}),
    });
    if (result.ok && !result.open) return redirect(`${home}?feito=1`);
    const query = new URLSearchParams(result.ok ? { feito: '1' } : { erro: result.error });
    for (const [name, schema] of Object.entries(kept)) {
      const value = schema.safeParse(rest[name]).data;
      if (value !== undefined) query.set(name, value);
    }
    return redirect(`${home}/${page}?${query.toString()}`);
  });
