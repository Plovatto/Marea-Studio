import { imagePrefix, publicImagePrefix } from '@marea/schema';
import { appEnv } from '../auth/services.server.ts';

export interface ImageHome {
  bucket: Pick<R2Bucket, 'put' | 'delete' | 'list'>;
  prefix: (siteId: string) => string;
  cacheControl: string;
}

export interface ImageHomes {
  upload: ImageHome;
  all: readonly ImageHome[];
}

export const PRIVATE_IMAGE_CACHE = 'private, max-age=31536000, immutable';
const PUBLIC_IMAGE_CACHE = 'public, max-age=31536000, immutable';

export function imageHomes(): ImageHomes {
  const { BUCKET, IMAGES } = appEnv();
  const legacy = { bucket: BUCKET, prefix: imagePrefix, cacheControl: PRIVATE_IMAGE_CACHE };
  if (!IMAGES) return { upload: legacy, all: [legacy] };
  const fresh = { bucket: IMAGES, prefix: publicImagePrefix, cacheControl: PUBLIC_IMAGE_CACHE };
  return { upload: fresh, all: [legacy, fresh] };
}
