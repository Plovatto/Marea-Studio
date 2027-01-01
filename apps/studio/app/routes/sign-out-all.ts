import { failureName, responseHeadersContext } from '@marea/worker-kit';
import { redirectDocument, type ActionFunctionArgs } from 'react-router';
import { cookiesOf, getAuth, SIGN_IN_PATH } from '../auth/auth.server.ts';
import { guarded } from '../auth/guard.server.ts';
import { refuse } from '../lib/responses.server.ts';

async function revoke(
  request: Request,
): Promise<{ response: Response | undefined; reason: string }> {
  try {
    const response = await getAuth().api.revokeSessions({
      headers: request.headers,
      asResponse: true,
    });
    return { response: response.ok ? response : undefined, reason: String(response.status) };
  } catch (error) {
    return { response: undefined, reason: failureName(error) };
  }
}

export const action = guarded(
  'authenticated',
  async ({ request, context }: ActionFunctionArgs, session) => {
    const { response, reason } = await revoke(request);
    if (!response) {
      console.error('sign out of all devices failed', reason, session.user.id);
      return refuse(500, 'error.unexpected');
    }
    context.get(responseHeadersContext).delete('set-cookie');
    const headers = cookiesOf(response);
    if (request.headers.get('content-type')?.startsWith('application/json')) {
      return Response.json({ status: 'revoked' }, { headers });
    }
    return redirectDocument(SIGN_IN_PATH, { headers });
  },
);
