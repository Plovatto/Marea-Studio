export const IMAGE_ROOT = '/_img/';

export const SMALL_IMAGE_ROOT = `${IMAGE_ROOT}s/`;

export const SMALL_IMAGE_WIDTH = 828;

export const FREE_IMAGE_WIDTH = 1600;

export const PHONE_QUERY = '(width < 600px)';

export const imageSrc = (root: string, key: string) =>
  `${root}${key.slice(key.lastIndexOf('/') + 1)}`;

export const smallImageSrc = (root: string, key: string) =>
  root === IMAGE_ROOT ? imageSrc(SMALL_IMAGE_ROOT, key) : undefined;
