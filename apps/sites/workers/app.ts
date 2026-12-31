import { env } from 'cloudflare:workers';
import { createWorker, type SecurityOptions } from '@marea/worker-kit';
import { CHECK_HEADER } from '../app/page/documents.ts';
import { isStyleHash, STYLE_HASH_HEADER } from '../app/page/first-text.ts';
import { parseEnv } from './env.ts';

const { STUDIO_ORIGIN, IMAGES_PUBLIC_ORIGIN } = parseEnv(env);

const PAGE_SECURITY: SecurityOptions = {
  inlineScripts: false,
  ...(IMAGES_PUBLIC_ORIGIN ? { images: [IMAGES_PUBLIC_ORIGIN] } : {}),
  referrerPolicy: 'strict-origin-when-cross-origin',
};

function security(_request: Request, headers: Headers): SecurityOptions {
  const framed = headers.has(CHECK_HEADER);
  const hash = headers.get(STYLE_HASH_HEADER);
  headers.delete(CHECK_HEADER);
  headers.delete(STYLE_HASH_HEADER);
  const base =
    hash !== null && isStyleHash(hash) ? { ...PAGE_SECURITY, styles: [hash] } : PAGE_SECURITY;
  return framed ? { ...base, frames: [STUDIO_ORIGIN], connects: [STUDIO_ORIGIN] } : base;
}

export default createWorker(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
  security,
);
