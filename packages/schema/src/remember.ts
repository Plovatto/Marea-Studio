const KEPT = 256;

export function remember<Value>(cache: Map<string, Value>, key: string, make: () => Value) {
  const known = cache.get(key);
  if (known !== undefined) return known;
  const value = make();
  if (cache.size >= KEPT) cache.clear();
  cache.set(key, value);
  return value;
}
