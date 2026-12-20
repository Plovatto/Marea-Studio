import { redirect, type ActionFunctionArgs } from 'react-router';
import { dismissKeyInvite } from '../ai/key.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const action = guarded('authenticated', async (_args: ActionFunctionArgs, session) => {
  await dismissKeyInvite(session.user.id);
  return redirect('/');
});
