import { env } from 'cloudflare:workers';
import { addressOf, imageName, imagePrefix, imageTypeOf } from '@marea/schema';
import { parseEnv } from '../../workers/env.ts';
import { answer, fromCache, hostAt, slugOfRequest } from './serve.ts';

const IMMUTABLE = 'public, max-age=31536000, immutable';

const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

async function load(address: string, name: string) {
  const host = await hostAt(address);
  if (!host) return undefined;
  const object = await parseEnv(env).BUCKET.get(`${imagePrefix(host.siteId)}${name}`);
  if (!object) return undefined;
  return new Response(object.body, {
    headers: {
      'content-type': imageTypeOf(name),
      'cache-control': IMMUTABLE,
      etag: object.httpEtag,
    },
  });
}

export async function serveImage(request: Request, file: string | undefined) {
  const slug = slugOfRequest(new URL(request.url));
  const name = imageName.safeParse(file);
  if (!slug || !name.success) return missing();
  try {
    const address = addressOf(slug);
    const image = await fromCache(`https://${address}/_img/${name.data}`, () =>
      load(address, name.data),
    );
    return image ? answer(request, image) : missing();
  } catch {
    console.error('image serving failed');
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
