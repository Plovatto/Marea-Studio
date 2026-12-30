export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const hasOnlyKeys = (value: object, keys: readonly string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export interface KeyList {
  readonly all: readonly string[];
  readonly required: readonly string[];
}

export const hasKeyList = (value: object, keys: KeyList) =>
  hasOnlyKeys(value, keys.all) && keys.required.every((key) => Object.hasOwn(value, key));

export const hasExactKeys = (value: object, keys: readonly string[]) =>
  Object.keys(value).length === keys.length &&
  hasOnlyKeys(value, keys) &&
  keys.every((key) => Object.hasOwn(value, key));
