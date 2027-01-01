import { IMAGE_FORMATS } from './enums.ts';

export const IMAGE_NAME_PATTERN = String.raw`[a-z0-9]{10,24}\.(?:${IMAGE_FORMATS.join('|')})`;

export const IMAGE_KEY_PATTERN = `sites/[a-z0-9-]{1,36}/(?:img|pub)/${IMAGE_NAME_PATTERN}`;

const PUBLIC_IMAGE_KEY = new RegExp(`^sites/[a-z0-9-]{1,36}/pub/${IMAGE_NAME_PATTERN}$`);

export const isPublicImageKey = (key: string) => PUBLIC_IMAGE_KEY.test(key);

const IMAGE_KEY = new RegExp(`^${IMAGE_KEY_PATTERN}$`);

export const isImageKey = (key: string) => IMAGE_KEY.test(key);
