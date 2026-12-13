import { createRequestHandler, RouterContextProvider, type ServerBuild } from 'react-router';
import { nonceContext, responseHeadersContext } from './nonce.ts';
import { withSecurityHeaders, type SecurityOptions } from './security.ts';

type GeneratedServerBuild = { [Key in keyof ServerBuild]: ServerBuild[Key] | undefined };

export function createWorker(
  build: () => Promise<GeneratedServerBuild>,
  mode: string,
  security: SecurityOptions = {},
) {
  const handle = createRequestHandler(build as () => Promise<ServerBuild>, mode);
  const options = { ...security, development: mode === 'development' };

  return {
    fetch: async (request: Request) => {
      const nonce = crypto.randomUUID().replaceAll('-', '');
      const context = new RouterContextProvider();
      context.set(nonceContext, nonce);
      const extra = new Headers();
      context.set(responseHeadersContext, extra);
      const response = withSecurityHeaders(await handle(request, context), nonce, options);
      for (const [name, value] of extra) response.headers.append(name, value);
      return response;
    },
  };
}
