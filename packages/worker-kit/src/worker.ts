import { createRequestHandler, RouterContextProvider, type ServerBuild } from 'react-router';
import { applyExtraHeaders } from './extra-headers.ts';
import { nonceContext, responseHeadersContext } from './nonce.ts';
import { withSecurityHeaders, type SecurityOptions, type SecurityPicker } from './security.ts';

type GeneratedServerBuild = { [Key in keyof ServerBuild]: ServerBuild[Key] | undefined };

function choose(security: SecurityOptions | SecurityPicker, request: Request, response: Response) {
  if (typeof security !== 'function') return { handled: response, options: security };
  const handled = new Response(response.body, response);
  return { handled, options: security(request, handled.headers) };
}

export function createWorker(
  build: () => Promise<GeneratedServerBuild>,
  mode: string,
  security: SecurityOptions | SecurityPicker = {},
) {
  const handle = createRequestHandler(build as () => Promise<ServerBuild>, mode);
  const development = mode === 'development';

  return {
    fetch: async (request: Request) => {
      const nonce = crypto.randomUUID().replaceAll('-', '');
      const context = new RouterContextProvider();
      context.set(nonceContext, nonce);
      const extra = new Headers();
      context.set(responseHeadersContext, extra);
      const { handled, options } = choose(security, request, await handle(request, context));
      const response = withSecurityHeaders(handled, nonce, { ...options, development });
      applyExtraHeaders(response, extra);
      return response;
    },
  };
}
