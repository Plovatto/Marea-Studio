import { env } from 'cloudflare:workers';
import { createWorker, type SecurityOptions } from '@marea/worker-kit';
import { CHECK_HEADER } from '../app/page/documents.ts';
import { parseEnv } from './env.ts';

const { STUDIO_ORIGIN } = parseEnv(env);

const PAGE_SECURITY: SecurityOptions = {
  inlineScripts: false,
  referrerPolicy: 'strict-origin-when-cross-origin',
};

function security(_request: Request, headers: Headers): SecurityOptions {
  const framed = headers.has(CHECK_HEADER);
  headers.delete(CHECK_HEADER);
  return framed
    ? { ...PAGE_SECURITY, frames: [STUDIO_ORIGIN], connects: [STUDIO_ORIGIN] }
    : PAGE_SECURITY;
}

export default createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  security,
);
