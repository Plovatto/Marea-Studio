import { redirect } from 'react-router';
import { privacyAction, privacyHome } from '../admin/privacy-action.server.ts';
import { exportVisitor } from '../admin/privacy-panel.server.ts';

export const action = privacyAction(async (userId, siteId, form) => {
  const result = await exportVisitor(userId, siteId, form);
  if (result instanceof Response) return result;
  return redirect(`${privacyHome(siteId)}?erro=${result.error}`);
});
