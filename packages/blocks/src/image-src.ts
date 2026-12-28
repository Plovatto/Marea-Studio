export const IMAGE_ROOT = '/_img/';

export const imageSrc = (root: string, key: string) =>
  `${root}${key.slice(key.lastIndexOf('/') + 1)}`;
