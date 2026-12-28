import { redirectDocument, type ActionFunctionArgs } from 'react-router';
import { cookiesOf, getAuth, SIGN_IN_PATH } from '../auth/auth.server.ts';
import { guarded } from '../auth/guard.server.ts';

export const action = guarded('authenticated', async ({ request }: ActionFunctionArgs) => {
  const response = await getAuth().api.revokeSessions({
    headers: request.headers,
    asResponse: true,
  });
  return redirectDocument(SIGN_IN_PATH, { headers: cookiesOf(response) });
});
