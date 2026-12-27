export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const hasOnlyKeys = (value: object, keys: readonly string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export const hasExactKeys = (value: object, keys: readonly string[]) =>
  Object.keys(value).length === keys.length &&
  hasOnlyKeys(value, keys) &&
  keys.every((key) => Object.hasOwn(value, key));
