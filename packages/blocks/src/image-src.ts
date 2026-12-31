import { isPublicImageKey } from '@marea/schema/values';

export const IMAGE_ROOT = '/_img/';

export const SMALL_IMAGE_ROOT = `${IMAGE_ROOT}s/`;

export const SMALL_IMAGE_WIDTH = 828;

export const FREE_IMAGE_WIDTH = 1600;

export const PHONE_QUERY = '(width < 600px)';

const onImageOrigin = (origin: string, key: string) => origin !== '' && isPublicImageKey(key);

export const imageSrc = (root: string, origin: string, key: string) =>
  onImageOrigin(origin, key) ? `${origin}/${key}` : `${root}${key.slice(key.lastIndexOf('/') + 1)}`;

export const smallImageSrc = (root: string, origin: string, key: string) =>
  root === IMAGE_ROOT && !onImageOrigin(origin, key)
    ? imageSrc(SMALL_IMAGE_ROOT, '', key)
    : undefined;
