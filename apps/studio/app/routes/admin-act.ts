import { adminPath } from '@marea/schema';
import type { ActionFunctionArgs } from 'react-router';
import { redirect } from 'react-router';
import { runPanelAction } from '../admin/plans-panel.server.ts';
import { guarded } from '../auth/guard.server.ts';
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
    const { back: asked, ...fields }: Record<string, unknown> = Object.fromEntries(
      await request.formData(),
    );
    const back = asked === 'cobrancas' ? 'cobrancas' : 'assinantes';
    const result = await runPanelAction(session.user.id, params.siteId, toInput(fields));
    const target = `${adminPath(ownedSiteId(params.siteId))}/${back}`;
    return redirect(result.ok ? `${target}?feito=1` : `${target}?erro=${result.error}`);
  },
);
