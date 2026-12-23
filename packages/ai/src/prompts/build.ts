import type { Site } from '@marea/schema';

export const block = (tag: string, lines: readonly string[]) =>
  [`<${tag}>`, ...lines.map((line) => `- ${line}`), `</${tag}>`].join('\n');

export const prompt = (...blocks: readonly string[]) => blocks.join('\n\n');

export function cachedBy<Key, Value>(build: (key: Key) => Value) {
  const known = new Map<Key, Value>();
  return (key: Key): Value => {
    const value = known.get(key) ?? build(key);
    known.set(key, value);
    return value;
  };
}

export const pageForModel = (site: Site) => JSON.stringify({ ...site, translations: undefined });
