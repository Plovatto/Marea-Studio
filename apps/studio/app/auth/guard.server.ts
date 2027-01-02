import { responseHeadersContext } from '@marea/worker-kit';
import { redirectDocument, type ActionFunctionArgs } from 'react-router';
import { getAuth, RECENT_SECONDS, SIGN_IN_PATH } from './auth.server.ts';
import { rememberNext, returnPathFor } from './next.server.ts';
import { appEnv } from './services.server.ts';

const PRIVATE = 'private, no-store';

export type Access = 'public' | 'external' | 'authenticated' | 'recent';

type Args = Pick<ActionFunctionArgs, 'request' | 'context'>;
type Session = NonNullable<Awaited<ReturnType<ReturnType<typeof getAuth>['api']['getSession']>>>;

export async function readSession({ request, context }: Args): Promise<Session | null> {
  const { headers, response } = await getAuth().api.getSession({
    headers: request.headers,
    returnHeaders: true,
  });
  for (const value of headers.getSetCookie()) {
    context.get(responseHeadersContext).append('set-cookie', value);
  }
  return response;
}

function assertSameOrigin(request: Request) {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const expected = new URL(appEnv().BETTER_AUTH_URL).origin;
  if (request.headers.get('origin') !== expected) {
    throw Response.json({ error: 'request.forbidden' }, { status: 403 });
  }
}

const returnInit = (request: Request) => {
  const next = returnPathFor(new URL(request.url).pathname);
  return next ? { headers: { 'set-cookie': rememberNext(next) } } : {};
};

export function requireRecent(request: Request, session: Session) {
  if (Date.now() - session.session.createdAt.getTime() > RECENT_SECONDS * 1000) {
    throw redirectDocument(`${SIGN_IN_PATH}?reauth=1`, returnInit(request));
  }
}

export function guarded<A extends Args, R, L extends Access>(
  access: L,
  handler: (args: A, session: L extends 'public' | 'external' ? null : Session) => R,
) {
  const run = async (args: A): Promise<Awaited<R>> => {
    if (access !== 'public') args.context.get(responseHeadersContext).set('cache-control', PRIVATE);
    if (access !== 'external') assertSameOrigin(args.request);
    const anonymous = access === 'public' || access === 'external';
    const session = anonymous ? null : await readSession(args);
    if (!anonymous && !session) throw redirectDocument(SIGN_IN_PATH, returnInit(args.request));
    if (access === 'recent' && session) requireRecent(args.request, session);
    return await handler(args, session as L extends 'public' | 'external' ? null : Session);
  };
  return Object.assign(run, { access });
}

export function operatorGuarded<A extends Args, R>(handler: (args: A, session: Session) => R) {
  const run = async (args: A): Promise<Awaited<R>> => {
    args.context.get(responseHeadersContext).set('cache-control', PRIVATE);
    assertSameOrigin(args.request);
    const session = await readSession(args);
    const operator = appEnv().OPERATOR_EMAIL;
    if (!session || !operator || session.user.email.trim().toLowerCase() !== operator) {
      throw new Response(null, { status: 404 });
    }
    requireRecent(args.request, session);
    return await handler(args, session);
  };
  return Object.assign(run, { access: 'recent' as const });
}
