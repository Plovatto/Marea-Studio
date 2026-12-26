import { adminPath, LIMITS } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { runPanelAction } from '../admin/plans-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { readFormUpTo } from '../lib/read-form.ts';
import { ownedSiteId } from '../sites/json.server.ts';

const toInput = ({ choice, days, confirm, ...rest }: Record<string, unknown>) => {
  const [planId, cycle] = typeof choice === 'string' ? choice.split('|') : [];
  return {
    ...rest,
    ...(planId && cycle ? { planId, cycle } : {}),
    ...(typeof days === 'string' ? { days: Number(days) } : {}),
    ...(confirm === 'yes' ? { confirm: true } : {}),
  };
};

export const action = guarded(
  'authenticated',
  async ({ request, params }: ActionFunctionArgs, session) => {
    const submitted = await readFormUpTo(request, LIMITS.panelFormBytes);
    const { back: asked, ...fields }: Record<string, unknown> = submitted ?? {};
    const back = asked === 'cobrancas' ? 'cobrancas' : 'assinantes';
    const target = `${adminPath(ownedSiteId(params.siteId))}/${back}`;
    if (!submitted) return redirect(`${target}?erro=request.invalid`);
    const result = await runPanelAction(session.user.id, params.siteId, toInput(fields));
    return redirect(result.ok ? `${target}?feito=1` : `${target}?erro=${result.error}`);
  },
);
