import { env } from 'cloudflare:workers';
import { addressOf, imageName, imagePrefix, imageTypeOf, smallImagePrefix } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { parseEnv } from '../../workers/env.ts';
import { answer, fromCache, addressOfRequest, hostAt } from './serve.ts';

const IMAGE_CACHE_VERSION = 'v2';
const IMMUTABLE = 'public, max-age=31536000, s-maxage=86400, immutable';

const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

async function load(siteId: string, name: string, small: boolean) {
  const { BUCKET } = parseEnv(env);
  const object =
    (small ? await BUCKET.get(`${smallImagePrefix(siteId)}${name}`) : null) ??
    (await BUCKET.get(`${imagePrefix(siteId)}${name}`));
  if (!object) return undefined;
  return new Response(object.body, {
    headers: {
      'content-type': imageTypeOf(name),
      'cache-control': IMMUTABLE,
      etag: object.httpEtag,
    },
  });
}

async function liveSiteOf(address: string) {
  const host = await hostAt(address);
  if (!host) return undefined;
  if (host.redirectTo === undefined) return host.siteId;
  const current = await hostAt(addressOf(host.redirectTo));
  return current?.siteId === host.siteId ? host.siteId : undefined;
}

export async function serveImage(request: Request, file: string | undefined, small = false) {
  const address = addressOfRequest(new URL(request.url));
  const name = imageName.safeParse(file);
  if (!address || !name.success) return missing();
  try {
    const siteId = await liveSiteOf(address);
    if (!siteId) return missing();
    const image = await fromCache(
      `https://${address}/_img/${IMAGE_CACHE_VERSION}/${small ? 's/' : ''}${name.data}`,
      () => load(siteId, name.data, small),
    );
    return image ? answer(request, image) : missing();
  } catch (error) {
    logFailure('image serving failed', error);
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
