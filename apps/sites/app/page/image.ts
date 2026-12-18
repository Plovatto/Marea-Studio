import { env } from 'cloudflare:workers';
import { addressOf, imageName, imagePrefix, imageTypeOf } from '@marea/schema';
import { parseEnv } from '../../workers/env.ts';
import { matches, siteIdAt, slugOfRequest } from './serve.ts';

const IMMUTABLE = 'public, max-age=31536000, immutable';

const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

export async function serveImage(request: Request, file: string | undefined) {
  const slug = slugOfRequest(new URL(request.url));
  const name = imageName.safeParse(file);
  if (!slug || !name.success) return missing();
  try {
    const siteId = await siteIdAt(addressOf(slug));
    if (!siteId) return missing();
    const object = await parseEnv(env).BUCKET.get(`${imagePrefix(siteId)}${name.data}`);
    if (!object) return missing();
    const headers = {
      'content-type': imageTypeOf(name.data),
      'cache-control': IMMUTABLE,
      etag: object.httpEtag,
    };
    if (matches(request.headers.get('if-none-match'), object.httpEtag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { headers });
  } catch {
    console.error('image serving failed');
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
